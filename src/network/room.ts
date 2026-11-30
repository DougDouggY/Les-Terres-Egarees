import type { DataConnection, Peer } from "peerjs";
export type RoomMessage = { kind: string; [key: string]: unknown };
type Envelope = {
  protocol: 1;
  room: string;
  sender: string;
  target?: string;
  message: RoomMessage;
};
/** Private two-person room. BroadcastChannel is a same-browser shortcut; WebRTC connects PCs. */
export class CoopRoom {
  readonly member = crypto.randomUUID();
  readonly code: string;
  private channel?: BroadcastChannel;
  private peer?: Peer;
  private connection?: DataConnection;
  private partner?: string;
  private closed = false;
  private timer?: ReturnType<typeof setInterval>;
  private lastSeen = Date.now();
  private route: "local" | "rtc" | undefined;
  constructor(
    readonly host: boolean,
    code: string | undefined,
    private onMessage: (m: RoomMessage) => void,
    private onStatus: (s: string, connected: boolean) => void,
  ) {
    this.code = code
      ? code.toUpperCase().replace(/[^A-Z0-9]/g, "")
      : crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(this.code))
      throw Error("Le code doit comporter 10 lettres ou chiffres.");
  }
  get connected() {
    return !!this.route;
  }
  async open() {
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(`lte-coop-v1-${this.code}`);
      this.channel.onmessage = (e) => this.receive(e.data, "local");
    }
    this.onStatus(
      this.host
        ? "Salon créé · En attente du joueur 2…"
        : "Recherche du salon…",
      false,
    );
    this.timer = setInterval(() => {
      if (this.closed) return;
      if (this.connected) {
        this.send({ kind: "ping" });
        if (Date.now() - this.lastSeen > 30000)
          this.lost("Connexion interrompue. La partie est en pause.");
      } else if (!this.host) this.broadcast({ kind: "hello" });
    }, 2000);
    if (!this.host) this.broadcast({ kind: "hello" });
    try {
      const { Peer } = await import("peerjs");
      if (this.closed) return;
      const test = import.meta.env.VITE_COOP_SIGNAL_URL as string | undefined;
      const url = test ? new URL(test) : null;
      const options = url
        ? {
            host: url.hostname,
            port: Number(url.port),
            path: url.pathname,
            secure: url.protocol === "https:",
            config: { iceServers: [] },
          }
        : {};
      this.peer = new Peer(
        this.host ? `lte-v1-${this.code}` : (undefined as unknown as string),
        options,
      );
      this.peer.on("open", () => {
        if (!this.host && !this.connected)
          this.bind(
            this.peer!.connect(`lte-v1-${this.code}`, { reliable: true }),
          );
        if (this.host && !this.connected)
          this.onStatus(
            "Salon disponible sur deux PC · En attente du joueur 2…",
            false,
          );
      });
      this.peer.on("connection", (c) => this.bind(c));
      this.peer.on("error", () => {
        if (!this.connected)
          this.onStatus(
            "Liaison Internet indisponible ou salon introuvable. Le test dans deux onglets du même navigateur reste disponible. Vérifiez le code ou recréez le salon.",
            false,
          );
      });
    } catch {
      if (!this.connected)
        this.onStatus(
          "Connexion Internet indisponible. Le test dans deux onglets du même navigateur reste disponible.",
          false,
        );
    }
  }
  private bind(c: DataConnection) {
    if (this.closed || (this.connection && this.connection !== c)) {
      c.close();
      return;
    }
    this.connection = c;
    setTimeout(() => {
      if (!this.closed && !this.connected && !c.open)
        this.onStatus(
          "La liaison directe n’aboutit pas. Vérifiez le réseau et le code, ou testez deux onglets du même navigateur.",
          false,
        );
    }, 25000);
    c.on("open", () => {
      if (!this.host) c.send(this.envelope({ kind: "hello" }));
    });
    c.on("data", (d) => this.receive(d as Envelope, "rtc"));
    c.on("close", () => {
      if (this.route === "rtc")
        this.lost("Votre partenaire s’est déconnecté. La partie est en pause.");
    });
    c.on("error", () => {
      if (this.route === "rtc")
        this.lost("Connexion interrompue. La partie est en pause.");
    });
  }
  private envelope(message: RoomMessage): Envelope {
    return {
      protocol: 1,
      room: this.code,
      sender: this.member,
      target: this.partner,
      message,
    };
  }
  private broadcast(message: RoomMessage) {
    this.channel?.postMessage(this.envelope(message));
  }
  private receive(e: Envelope, route: "local" | "rtc") {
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
    this.lastSeen = Date.now();
    if (e.message.kind === "hello" && this.host) {
      this.send({ kind: "accepted" });
      this.onStatus(
        `Joueur 2 connecté · ${route === "local" ? "deux onglets" : "liaison Internet"}`,
        true,
      );
      this.onMessage({ kind: "connected" });
    } else if (e.message.kind === "accepted") {
      this.onStatus(
        `Joueur 1 connecté · ${route === "local" ? "deux onglets" : "liaison Internet"}`,
        true,
      );
    } else if (e.message.kind === "bye")
      this.lost("Votre partenaire a quitté le salon. La partie est en pause.");
    else if (e.message.kind !== "ping") this.onMessage(e.message);
  }
  send(message: RoomMessage) {
    if (this.route === "rtc") {
      if (this.connection?.open) this.connection.send(this.envelope(message));
    } else if (this.route === "local") this.broadcast(message);
  }
  private lost(message: string) {
    this.route = undefined;
    this.closed = true;
    clearInterval(this.timer);
    this.channel?.close();
    this.connection?.close();
    this.peer?.destroy();
    this.onStatus(message, false);
  }
  close() {
    this.send({ kind: "bye" });
    this.closed = true;
    this.route = undefined;
    clearInterval(this.timer);
    this.channel?.close();
    this.connection?.close();
    this.peer?.destroy();
  }
}
