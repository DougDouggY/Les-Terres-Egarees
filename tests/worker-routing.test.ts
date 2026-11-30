import { test } from "node:test";
import assert from "node:assert/strict";
const load = async () => (await import(String("../worker/index.ts"))).default;
test("relais : santé et routes invalides n’accèdent à aucune partie", async () => {
  const worker = await load();
  const env = {
    ALLOWED_ORIGINS: "https://game.example",
    ROOMS: {
      get() {
        throw Error("DO non requis");
      },
    },
  };
  assert.equal(
    (await worker.fetch(new Request("https://relay.example/health"), env))
      .status,
    200,
  );
  assert.equal(
    (await worker.fetch(new Request("https://relay.example/rooms/bad"), env))
      .status,
    404,
  );
});
test("relais : une origine non autorisée est refusée avant l’accès au salon", async () => {
  const worker = await load();
  const env = {
    ALLOWED_ORIGINS: "https://game.example",
    ROOMS: {
      get() {
        throw Error("Origine mal contrôlée");
      },
    },
  };
  const request = new Request("https://relay.example/rooms/ABCDEF1234", {
    headers: { Upgrade: "websocket", Origin: "https://intruder.example" },
  });
  assert.equal((await worker.fetch(request, env)).status, 403);
});
test("relais : le code détermine l’unique Durable Object du salon", async () => {
  const worker = await load();
  let code = "";
  const env = {
    ALLOWED_ORIGINS: "https://game.example",
    ROOMS: {
      idFromName(n: string) {
        code = n;
        return n;
      },
      get(n: string) {
        return { fetch: async () => new Response(n) };
      },
    },
  };
  const response = await worker.fetch(
    new Request("https://relay.example/rooms/ABCDEF1234", {
      headers: { Upgrade: "websocket", Origin: "https://game.example" },
    }),
    env,
  );
  assert.equal(await response.text(), "ABCDEF1234");
  assert.equal(code, "ABCDEF1234");
});

test("hébergement : les pages du jeu sont servies par ASSETS, les routes API invalides restent des 404", async () => {
  const worker = await load();
  let calls = 0;
  const env = {
    ALLOWED_ORIGINS: "",
    ROOMS: {
      get() {
        throw Error("Salon non requis");
      },
    },
    ASSETS: {
      fetch: async (request: Request) => {
        calls++;
        return new Response(`jeu:${new URL(request.url).pathname}`);
      },
    },
  };
  assert.equal(
    await (
      await worker.fetch(new Request("https://game.example/"), env)
    ).text(),
    "jeu:/",
  );
  assert.equal(
    (await worker.fetch(new Request("https://game.example/rooms/bad"), env))
      .status,
    404,
  );
  assert.equal(calls, 1);
});
test("hébergement : les joueurs du domaine du jeu peuvent ouvrir un salon sur ce même domaine", async () => {
  const worker = await load();
  const env = {
    ALLOWED_ORIGINS: "https://other.example",
    ROOMS: {
      idFromName: (n: string) => n,
      get: () => ({ fetch: async () => new Response("salon") }),
    },
  };
  const response = await worker.fetch(
    new Request("https://game.example/rooms/ABCDEF1234", {
      headers: { Upgrade: "websocket", Origin: "https://game.example" },
    }),
    env,
  );
  assert.equal(await response.text(), "salon");
});
test("hébergement : le diagnostic de santé est JSON, sans cache et identifie le relais WebSocket", async () => {
  const worker = await load();
  const response = await worker.fetch(
    new Request("https://game.example/health"),
    {},
  );
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal((await response.json()).transport, "websocket");
});
