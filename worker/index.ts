interface Env {
  ROOMS: DurableObjectNamespace;
  ALLOWED_ORIGINS: string;
  ASSETS?: Fetcher;
}
type Seat = {
  owner: 1 | 2;
  member: string;
  room: string;
  build?: string;
  window: number;
  count: number;
};
function rejected(message: string) {
  const pair = new WebSocketPair();
  pair[1].accept();
  pair[1].send(JSON.stringify({ kind: "relay-error", message }));
  pair[1].close(4003, message);
  return new Response(null, {
    status: 101,
    webSocket: pair[0],
    headers: { "Sec-WebSocket-Protocol": "lte-coop" },
  });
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
    const build = url.searchParams.get("build") ?? "";
    if (!/^(?:local|[a-f0-9]{7,64})$/.test(build))
      return rejected("Version inconnue. Actualisez le jeu.");
    const token = request.headers
      .get("Sec-WebSocket-Protocol")
      ?.match(/(?:^|,\s*)lte-seat-([a-f0-9-]{36})(?:,|$)/)?.[1];
    if (!token) return rejected("Actualisez le jeu pour utiliser le relais.");
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
      ),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");
    return this.state.blockConcurrencyWhile(async () => {
      const sockets = this.state
        .getWebSockets()
        .filter((ws) => ws.readyState === 1);
      const host = sockets.find(
        (ws) => (ws.deserializeAttachment() as Seat).owner === 1,
      );
      const previous = sockets.find(
        (ws) => (ws.deserializeAttachment() as Seat).owner === owner,
      );
      const key = `seat-${owner}`;
      type Reservation = { hash: string; renewed: number };
      const reservation = await this.state.storage.get<Reservation>(key);
      const expired =
        !sockets.length &&
        reservation &&
        Date.now() - reservation.renewed > 24 * 60 * 60 * 1000;
      if (
        (previous && !reservation) ||
        (reservation && !expired && reservation.hash !== hash)
      )
        return rejected(
          previous
            ? "Ce salon est déjà occupé."
            : "Cette place est réservée. Reprenez-la depuis le navigateur d’origine.",
        );
      if (owner === 2 && !host)
        return rejected(
          "Hôte absent. Attendez son retour ou vérifiez le code.",
        );
      if (
        owner === 2 &&
        (host!.deserializeAttachment() as Seat).build !== build
      )
        return rejected("Versions différentes : actualisez les deux jeux.");
      if (
        owner === 1 &&
        sockets.some((ws) => {
          const seat = ws.deserializeAttachment() as Seat;
          return seat.owner === 2 && seat.build !== build;
        })
      )
        return rejected("Versions différentes : actualisez les deux jeux.");
      if (owner === 1 && expired && reservation.hash !== hash)
        await this.state.storage.delete("seat-2");
      await this.state.storage.put(key, { hash, renewed: Date.now() });
      const pair = new WebSocketPair(),
        server = pair[1];
      this.state.acceptWebSocket(server, [key]);
      server.serializeAttachment({
        owner,
        member,
        room,
        build,
        window: Date.now(),
        count: 0,
      } satisfies Seat);
      previous?.close(4001, "Place reprise dans un autre onglet");
      server.send(JSON.stringify({ kind: "relay-ready", owner }));
      if (owner === 1)
        for (const peer of sockets)
          if (peer !== previous)
            peer.send(JSON.stringify({ kind: "relay-peer-ready" }));
      return new Response(null, {
        status: 101,
        webSocket: pair[0],
        headers: { "Sec-WebSocket-Protocol": "lte-coop" },
      });
    });
  }
  webSocketMessage(socket: WebSocket, data: string | ArrayBuffer) {
    if (typeof data !== "string" || data.length > 3100000) {
      socket.close(1009, "Message trop volumineux");
      return;
    }
    if (socket.readyState !== 1) return;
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
          if (peer === socket || peer.readyState !== 1) return false;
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
    const peers = this.state
      .getWebSockets()
      .filter((peer) => peer !== socket && peer.readyState === 1);
    if (
      peers.some(
        (peer) => (peer.deserializeAttachment() as Seat).owner === seat.owner,
      )
    )
      return;
    for (const peer of peers) {
      try {
        peer.send(JSON.stringify({ kind: "relay-left", owner: seat.owner }));
      } catch {}
    }
  }
  webSocketError(socket: WebSocket) {
    this.webSocketClose(socket, 1011, "Connexion interrompue");
  }
}
