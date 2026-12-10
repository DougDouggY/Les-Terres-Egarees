import {
  forgetSeat,
  gameBuild,
  rememberSeat,
  type RecoverySeat,
} from "./recovery";
import { PeerLiveness } from "./peer-liveness";
import { configuredRelayAddress } from "./relay-settings";
export type RoomMessage = { kind: string; [key: string]: unknown };
type Envelope = {
  protocol: 1;
  room: string;
  sender: string;
  target?: string;
  message: RoomMessage;
};
/** Cloudflare WebSocket relay across PCs, or a same-origin local connection when no relay is configured. */
export class CoopRoom {
  readonly member: string;
  private token: string;
  private relay = "";
  private retry?: ReturnType<typeof setTimeout>;
  private relayReady = false;
  private waiting = false;
  readonly code: string;
  private channel?: BroadcastChannel;
  private socket?: WebSocket;
  private partner?: string;
  private closed = false;
  private timer?: ReturnType<typeof setInterval>;
  private readonly liveness = new PeerLiveness();
  private route: "local" | "relay" | undefined;
  constructor(
    readonly host: boolean,
    code: string | undefined,
    private onMessage: (m: RoomMessage) => void,
    private onStatus: (s: string, connected: boolean) => void,
    private recovery?: RecoverySeat,
  ) {
    this.member = recovery?.member ?? crypto.randomUUID();
    this.token = recovery?.token ?? crypto.randomUUID();
    this.code = code
      ? code.toUpperCase().replace(/[^A-Z0-9]/g, "")
      : Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
          String.fromCharCode(65 + (n % 26)),
        ).join("");
    if (!/^(?:[A-Z]{4}|[A-Z0-9]{10})$/.test(this.code))
      throw Error("Le code doit comporter quatre lettres.");
  }
  get connected() {
    return !!this.route;
  }
  async open() {
    this.onStatus(
      this.host ? "Création du salon…" : "Recherche du salon…",
      false,
    );
    this.relay = this.recovery?.relay ?? (await configuredRelayAddress());
    if (this.closed) return;
    if (this.relay) {
      window.addEventListener("offline", this.offline);
      window.addEventListener("online", this.online);
      this.connectRelay();
    } else {
      if (typeof BroadcastChannel === "undefined") {
        this.lost(
          "Configurez le serveur Cloudflare pour relier ces deux appareils.",
        );
        return;
      }
      this.channel = new BroadcastChannel(`lte-coop-v1-${this.code}`);
      this.channel.onmessage = (e) => this.receive(e.data, "local");
      this.onStatus(
        this.host
          ? "Salon local ouvert · Deux onglets du même navigateur"
          : "Recherche locale · Deux onglets du même navigateur",
        false,
      );
      if (!this.host)
        this.channel.postMessage(
          this.envelope({ kind: "hello", build: gameBuild }),
        );
    }
    document.addEventListener("visibilitychange", this.visibilityChanged);
    this.timer = setInterval(() => {
      if (this.closed) return;
      if (this.connected) {
        this.send({ kind: "ping", relayHeartbeat: true });
        if (
          this.liveness.tick(
            Date.now(),
            document.visibilityState === "hidden",
          ) === "lost"
        ) {
          if (this.relay) this.socket?.close();
          else
            this.lost(
              "Votre partenaire ne répond plus. La partie est en pause.",
            );
        }
      } else if (!this.host && this.channel)
        this.channel.postMessage(
          this.envelope({ kind: "hello", build: gameBuild }),
        );
    }, 2000);
  }
  private offline = () => {
    this.waitForPeer();
    this.socket?.close();
  };
  private online = () => {
    if (this.socket && this.socket.readyState < WebSocket.CLOSED) return;
    clearTimeout(this.retry);
    this.connectRelay();
  };
  private connectRelay() {
    if (this.closed || !navigator.onLine) return;
    try {
      const url = new URL(this.relay);
      url.protocol = ["https:", "wss:"].includes(url.protocol) ? "wss:" : "ws:";
      url.pathname = url.pathname.replace(/\/$/, "") + `/rooms/${this.code}`;
      url.searchParams.set("role", this.host ? "host" : "guest");
      url.searchParams.set("member", this.member);
      url.searchParams.set("build", gameBuild);
      const socket = new WebSocket(url, ["lte-coop", `lte-seat-${this.token}`]);
      this.socket = socket;
      socket.onmessage = (e) => {
        if (this.closed || socket !== this.socket) return;
        try {
          const m = JSON.parse(String(e.data));
          if (m.kind === "relay-ready") {
            if (m.owner !== (this.host ? 1 : 2)) {
              this.lost("Place de joueur invalide.");
              return;
            }
            this.relayReady = true;
            rememberSeat({
              code: this.code,
              owner: m.owner,
              member: this.member,
              token: this.token,
              build: gameBuild,
              relay: this.relay,
            });
            if (this.host)
              this.onStatus(
                "Salon Cloudflare ouvert · En attente du joueur 2…",
                false,
              );
            else this.hello();
          } else if (m.kind === "relay-peer-ready" && !this.host) {
            this.hello();
          } else if (m.kind === "relay-pong") {
            if (m.peerPresent === true) this.liveness.observe();
            else if (this.connected) this.waitForPeer();
          } else if (m.kind === "relay-error") {
            if (
              !this.host &&
              (this.recovery || this.waiting) &&
              String(m.message).startsWith("Hôte absent")
            )
              return;
            this.lost(String(m.message));
          } else if (m.kind === "relay-left") this.waitForPeer();
          else this.receive(m, "relay");
        } catch {
          this.lost("Le serveur de connexion a envoyé un message invalide.");
        }
      };
      socket.onclose = (e) => {
        if (this.closed || socket !== this.socket) return;
        this.relayReady = false;
        if (e.code === 4001) {
          this.lost("Cette place a été reprise dans un autre onglet.");
          return;
        }
        this.waitForPeer();
        this.retry = setTimeout(() => this.connectRelay(), 2000);
      };
    } catch {
      this.lost("Adresse du serveur Cloudflare invalide.");
    }
  }
  private hello() {
    if (this.relayReady && this.socket?.readyState === WebSocket.OPEN)
      this.socket.send(
        JSON.stringify(this.envelope({ kind: "hello", build: gameBuild })),
      );
  }
  private waitForPeer() {
    this.route = undefined;
    this.waiting = true;
    this.onStatus(
      "Connexion interrompue. Partie en pause, en attente de reconnexion…",
      false,
    );
  }
  private visibilityChanged = () => {
    if (this.closed || document.visibilityState !== "visible") return;
    this.liveness.resume();
    if (this.connected) this.send({ kind: "ping", relayHeartbeat: true });
    else if (!this.host && this.channel)
      this.channel.postMessage(
        this.envelope({ kind: "hello", build: gameBuild }),
      );
  };
  private envelope(message: RoomMessage): Envelope {
    return {
      protocol: 1,
      room: this.code,
      sender: this.member,
      target: this.partner,
      message,
    };
  }
  private receive(e: Envelope, route: "local" | "relay") {
    if (
      this.closed ||
      !e ||
      e.protocol !== 1 ||
      e.room !== this.code ||
      e.sender === this.member ||
      (e.target && e.target !== this.member) ||
      !e.message ||
      typeof e.message.kind !== "string"
    )
      return;
    if (this.partner && this.partner !== e.sender) return;
    const handshake = e.message.kind === (this.host ? "hello" : "accepted");
    if (!this.route && !handshake) return;
    if (handshake && e.message.build !== gameBuild) {
      if (this.host && route === "local") {
        this.channel?.postMessage({
          ...this.envelope({ kind: "accepted", build: gameBuild }),
          target: e.sender,
        });
      } else {
        this.onStatus(
          "Versions différentes : actualisez les deux jeux avant de reprendre.",
          false,
        );
        this.close("version");
      }
      return;
    }
    if (this.route && this.route !== route) return;
    if (!this.partner && e.message.kind !== (this.host ? "hello" : "accepted"))
      return;
    this.partner = e.sender;
    this.route = route;
    this.waiting = false;
    this.liveness.observe();
    if (e.message.kind === "hello" && this.host) {
      this.send({ kind: "accepted", build: gameBuild });
      this.onStatus(
        `Joueur 2 connecté · ${route === "local" ? "deux onglets" : "Cloudflare"}`,
        true,
      );
      this.onMessage({ kind: "connected" });
    } else if (e.message.kind === "accepted") {
      this.onStatus(
        `Joueur 1 connecté · ${route === "local" ? "deux onglets" : "Cloudflare"}`,
        true,
      );
      this.onMessage({ kind: "connected" });
    } else if (e.message.kind === "bye") {
      this.lost(
        e.message.reason === "version"
          ? "Versions différentes : actualisez les deux jeux."
          : e.message.reason === "sync-error"
            ? "La synchronisation du partenaire a été interrompue. La partie est en pause."
            : "Votre partenaire a quitté le salon. La partie est en pause.",
      );
    } else if (e.message.kind === "ping") this.send({ kind: "pong" });
    else if (e.message.kind !== "pong") this.onMessage(e.message);
  }
  send(message: RoomMessage) {
    if (
      this.relayReady &&
      this.socket?.readyState === WebSocket.OPEN &&
      (this.route === "relay" || message.relayHeartbeat === true)
    )
      this.socket.send(JSON.stringify(this.envelope(message)));
    else if (this.route === "local")
      this.channel?.postMessage(this.envelope(message));
  }
  private lost(message: string) {
    if (this.closed) return;
    this.dispose();
    this.onStatus(message, false);
  }
  private dispose() {
    this.closed = true;
    this.route = undefined;
    clearInterval(this.timer);
    clearTimeout(this.retry);
    document.removeEventListener("visibilitychange", this.visibilityChanged);
    window.removeEventListener("offline", this.offline);
    window.removeEventListener("online", this.online);
    this.channel?.close();
    this.socket?.close();
  }
  suspend() {
    if (!this.relay) this.send({ kind: "bye", reason: "left" });
    this.dispose();
  }
  close(reason: "left" | "version" | "sync-error" = "left") {
    this.send({ kind: "bye", reason });
    if (reason === "left") forgetSeat(this.member);
    this.dispose();
  }
}
