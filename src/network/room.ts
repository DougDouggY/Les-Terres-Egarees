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
  readonly member = crypto.randomUUID();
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
  ) {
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
    const relay = await configuredRelayAddress();
    if (this.closed) return;
    if (relay) {
      try {
        const url = new URL(relay);
        url.protocol =
          url.protocol.startsWith("https") || url.protocol === "wss:"
            ? "wss:"
            : "ws:";
        url.pathname = url.pathname.replace(/\/$/, "") + `/rooms/${this.code}`;
        url.searchParams.set("role", this.host ? "host" : "guest");
        url.searchParams.set("member", this.member);
        this.socket = new WebSocket(url);
        this.socket.onmessage = (e) => {
          try {
            const m = JSON.parse(String(e.data));
            if (m.kind === "relay-ready") {
              if (m.owner !== (this.host ? 1 : 2)) {
                this.lost("Place de joueur invalide.");
                return;
              }
              if (this.host)
                this.onStatus(
                  "Salon Cloudflare ouvert · En attente du joueur 2…",
                  false,
                );
              else
                this.socket!.send(
                  JSON.stringify(this.envelope({ kind: "hello" })),
                );
            } else if (m.kind === "relay-pong") {
              if (m.peerPresent === true) this.liveness.observe();
            } else if (m.kind === "relay-error") this.lost(String(m.message));
            else if (m.kind === "relay-left")
              this.lost(
                "La connexion avec votre partenaire a été interrompue. La partie est en pause.",
              );
            else this.receive(m, "relay");
          } catch {
            this.lost("Le serveur de connexion a envoyé un message invalide.");
          }
        };
        this.socket.onerror = () =>
          this.lost(
            "Serveur Cloudflare inaccessible. Vérifiez son adresse et votre connexion.",
          );
        this.socket.onclose = (e) => {
          if (!this.closed)
            this.lost(
              e.reason ||
                "Connexion au serveur interrompue. La partie est en pause.",
            );
        };
      } catch {
        this.lost("Adresse du serveur Cloudflare invalide.");
        return;
      }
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
        this.channel.postMessage(this.envelope({ kind: "hello" }));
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
        )
          this.lost("Votre partenaire ne répond plus. La partie est en pause.");
      } else if (!this.host && this.channel)
        this.channel.postMessage(this.envelope({ kind: "hello" }));
    }, 2000);
  }
  private visibilityChanged = () => {
    if (this.closed || document.visibilityState !== "visible") return;
    this.liveness.resume();
    if (this.connected) this.send({ kind: "ping", relayHeartbeat: true });
    else if (!this.host && this.channel)
      this.channel.postMessage(this.envelope({ kind: "hello" }));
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
    if (this.route && this.route !== route) return;
    if (!this.partner && e.message.kind !== (this.host ? "hello" : "accepted"))
      return;
    this.partner = e.sender;
    this.route = route;
    this.liveness.observe();
    if (e.message.kind === "hello" && this.host) {
      this.send({ kind: "accepted" });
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
    } else if (e.message.kind === "bye")
      this.lost(
        e.message.reason === "version"
          ? "Versions différentes : actualisez les deux jeux."
          : e.message.reason === "sync-error"
            ? "La synchronisation du partenaire a été interrompue. La partie est en pause."
            : "Votre partenaire a quitté le salon. La partie est en pause.",
      );
    else if (e.message.kind === "ping") this.send({ kind: "pong" });
    else if (e.message.kind !== "pong") this.onMessage(e.message);
  }
  send(message: RoomMessage) {
    if (this.route === "relay" && this.socket?.readyState === WebSocket.OPEN)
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
    document.removeEventListener("visibilitychange", this.visibilityChanged);
    this.channel?.close();
    this.socket?.close();
  }
  close(reason: "left" | "version" | "sync-error" = "left") {
    this.send({ kind: "bye", reason });
    this.dispose();
  }
}
