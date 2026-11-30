interface Env {
  ROOMS: DurableObjectNamespace;
  ALLOWED_ORIGINS: string;
  ASSETS?: Fetcher;
}
type Seat = {
  owner: 1 | 2;
  member: string;
  room: string;
  window: number;
  count: number;
};
function rejected(message: string) {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].send(JSON.stringify({ kind: "relay-error", message }));
  pair[1].close(4003, message);
  return new Response(null, { status: 101, webSocket: pair[0] });
}
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === "/health")
      return Response.json(
        {
          service: "Les Terres Égarées · coopération",
          protocol: 1,
          transport: "websocket",
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (!url.pathname.startsWith("/rooms/"))
      return env.ASSETS
        ? env.ASSETS.fetch(request)
        : new Response("Ressource inconnue", { status: 404 });
    const match = url.pathname.match(/^\/rooms\/([A-Z]{4}|[A-Z0-9]{10})$/);
    if (!match || request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("Salon inconnu", { status: 404 });
    const origin = request.headers.get("Origin");
    if (
      !origin ||
      (origin !== url.origin &&
        !env.ALLOWED_ORIGINS.split(",").includes(origin))
    )
      return new Response("Origine refusée", { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(request);
  },
};
/** WebSocket relay with two server-assigned seats; the game host orders campaign revisions. */
export class GameRoom {
  constructor(private state: DurableObjectState) {}
  async fetch(request: Request) {
    const url = new URL(request.url),
      owner =
        url.searchParams.get("role") === "host"
          ? 1
          : url.searchParams.get("role") === "guest"
            ? 2
            : 0;
    const member = url.searchParams.get("member") ?? "",
      room = url.pathname.split("/").at(-1)!;
    if (!owner || !/^[a-f0-9-]{36}$/.test(member))
      return rejected("Identité de connexion invalide");
    const sockets = this.state.getWebSockets();
    if (
      sockets.some((ws) => (ws.deserializeAttachment() as Seat).owner === owner)
    )
      return rejected("Ce salon est déjà occupé");
    if (
      owner === 2 &&
      !sockets.some((ws) => (ws.deserializeAttachment() as Seat).owner === 1)
    )
      return rejected("Salon introuvable. Vérifiez le code");
    const pair = new WebSocketPair(),
      server = pair[1];
    this.state.acceptWebSocket(server, [`seat-${owner}`]);
    server.serializeAttachment({
      owner,
      member,
      room,
      window: Date.now(),
      count: 0,
    } satisfies Seat);
    server.send(JSON.stringify({ kind: "relay-ready", owner }));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== "string" || data.length > 3100000) {
      socket.close(1009, "Message trop volumineux");
      return;
    }
    const seat = socket.deserializeAttachment() as Seat;
    if (Date.now() - seat.window > 10000) {
      seat.window = Date.now();
      seat.count = 0;
    }
    if (++seat.count > 150) {
      socket.close(1008, "Trop de messages");
      return;
    }
    socket.serializeAttachment(seat);
    try {
      const e = JSON.parse(data);
      if (
        e.protocol !== 1 ||
        e.room !== seat.room ||
        e.sender !== seat.member ||
        typeof e.message?.kind !== "string"
      )
        return;
      if (e.message.kind === "ping" && e.message.relayHeartbeat === true) {
        const peerPresent = this.state.getWebSockets().some((peer) => {
          if (peer === socket) return false;
          const other = peer.deserializeAttachment() as Seat;
          return other.room === seat.room && other.owner !== seat.owner;
        });
        socket.send(JSON.stringify({ kind: "relay-pong", peerPresent }));
        return;
      }
      for (const peer of this.state.getWebSockets()) {
        if (peer === socket) continue;
        const other = peer.deserializeAttachment() as Seat;
        if (e.target && e.target !== other.member) continue;
        // Forward a new, bounded envelope; the sender and room are bound to the socket.
        peer.send(
          JSON.stringify({
            protocol: 1,
            room: seat.room,
            sender: seat.member,
            target: other.member,
            message: e.message,
          }),
        );
      }
    } catch {
      socket.close(1007, "Message invalide");
    }
  }
  webSocketClose(socket: WebSocket, code: number, reason: string) {
    const seat = socket.deserializeAttachment() as Seat;
    try {
      socket.close(code, reason);
    } catch {}
    for (const peer of this.state.getWebSockets())
      if (peer !== socket) {
        try {
          peer.send(JSON.stringify({ kind: "relay-left", owner: seat.owner }));
        } catch {}
      }
  }
  webSocketError(socket: WebSocket) {
    this.webSocketClose(socket, 1011, "Connexion interrompue");
  }
}
