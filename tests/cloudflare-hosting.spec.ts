import { test, expect, type Page } from "@playwright/test";
import { createCampaign } from "../src/game/campaign";
import { beginPrologue } from "../src/game/prologue";
import { encode } from "../src/game/save";
import { visibility } from "../src/game/vision";
function fixture() {
  const s = createCampaign(["north", "knight"]);
  beginPrologue(s);
  s.scene = null;
  delete s.chapter1!.pending;
  s.chapter1!.completed = ["prologue", "arrival-1", "arrival-2"];
  s.events = ["meeting", "sanctuary-guards"];
  s.merged = true;
  Object.assign(
    s.units.find((u) => u.id === "p1a")!,
    { x: 10, y: 10 },
  );
  Object.assign(
    s.units.find((u) => u.id === "p2a")!,
    { x: 14, y: 10 },
  );
  s.common = {
    round: 1,
    index: 0,
    queue: [
      "p1a",
      "p2a",
      ...s.units.filter((u) => !["p1a", "p2a"].includes(u.id)).map((u) => u.id),
    ],
  };
  s.initiativeVersion = 2;
  visibility(s);
  return encode(s);
}
async function waitUnit(p: Page, id: string) {
  await p
    .locator(`.initiative-entry[data-action="focus-${id}"]`)
    .first()
    .click();
  await p.locator('[data-action="close-unit"]').click();
  const map = p.locator("#map"),
    box = (await map.boundingBox())!;
  await map.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await p.locator('[data-action="wait"]').click();
}
async function save(p: Page) {
  await p.keyboard.press("Escape");
  await p.locator('.pause-menu [data-action="save"]').click();
  await p
    .getByLabel("Nom de la sauvegarde", { exact: true })
    .fill("Coop Cloudflare");
  await p
    .getByRole("button", { name: "Créer une sauvegarde", exact: true })
    .click();
  return p.evaluate(() =>
    JSON.parse(
      JSON.parse(localStorage.getItem("lte-manual-saves-v1")!).slots[0].payload,
    ),
  );
}
test("Worker complet : site officiel, ressources, configuration et API sur le même domaine", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator('[data-action="coop-menu"]')).toBeVisible();
  const health = await request.get("/health");
  expect(health.status()).toBe(200);
  expect((await health.json()).transport).toBe("websocket");
  expect((await request.get("/rooms/invalid")).status()).toBe(404);
  const config = await request.get("/coop-config.json");
  expect((await config.json()).relayUrl).toBe(
    "https://les-terres-egarees.jeferson-patry-sin.workers.dev",
  );
  expect((await request.get("/release.json")).status()).toBe(200);
  await page.locator('[data-action="coop-menu"]').click();
  await expect(page.locator("#coop-local-only")).not.toBeChecked();
  await expect(page.locator("#coop-relay")).toHaveValue("");
  expect(errors).toEqual([]);
});
test("Worker complet : deux navigateurs jouent et sauvegardent via le relais du site compilé", async ({
  browser,
}) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext(),
    a = await ca.newPage(),
    b = await cb.newPage();
  const errors: string[] = [],
    sockets: string[] = [];
  for (const p of [a, b]) {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("websocket", (ws) => sockets.push(ws.url()));
    await p.route("**/coop-config.json", (route) =>
      route.fulfill({ json: { relayUrl: "http://127.0.0.1:9010" } }),
    );
  }
  await ca.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined }),
  );
  await cb.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined }),
  );
  try {
    await a.goto("/");
    await a.evaluate((raw) => localStorage.setItem("lte-save", raw), fixture());
    await a.locator('[data-action="coop-menu"]').click();
    await a.locator("#coop-player-name").fill("Alice");
    await a.locator('[data-action="coop-load"]').click();
    await a.locator('[data-slot-legacy="lte-save"]').click();
    const code = (await a.locator(".coop-code").innerText()).trim();
    await b.goto("/");
    await b.locator('[data-action="coop-menu"]').click();
    await b.locator("#coop-player-name").fill("Basile");
    await b.locator("#coop-code").fill(code);
    await b.locator('[data-action="coop-join"]').click();
    for (const p of [a, b]) await expect(p.locator("#map")).toBeVisible();
    await waitUnit(a, "p1a");
    for (const p of [a, b])
      await expect(p.locator(".initiative-entry.current")).toHaveAttribute(
        "data-action",
        "focus-p2a",
      );
    await waitUnit(b, "p2a");
    for (const p of [a, b])
      await expect(p.locator(".initiative-entry.current")).toHaveAttribute(
        "data-action",
        "focus-p1b",
      );
    const sa = await save(a),
      sb = await save(b);
    expect(sa.playerNames).toEqual(["Alice", "Basile"]);
    expect(sb.playerNames).toEqual(sa.playerNames);
    expect(
      sa.units.map((u: any) => [u.id, u.hp, u.xp, u.level, u.x, u.y]),
    ).toEqual(sb.units.map((u: any) => [u.id, u.hp, u.xp, u.level, u.x, u.y]));
    expect(sa.common).toEqual(sb.common);
    expect(
      sockets.filter((url) => url.includes(`/rooms/${code}`)),
    ).toHaveLength(2);
    expect(errors).toEqual([]);
    await a.screenshot({ path: "artifacts/cloudflare-full-site.png" });
  } finally {
    await ca.close();
    await cb.close();
  }
});

test("Worker complet : nouveau salon et trois variantes graphiques sans ressources manquantes", async ({
  browser,
}) => {
  const ca = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    }),
    cb = await browser.newContext(),
    a = await ca.newPage(),
    b = await cb.newPage();
  const errors: string[] = [];
  try {
    for (const p of [a, b]) {
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/coop-config.json", (route) =>
        route.fulfill({ json: { relayUrl: "http://127.0.0.1:9010" } }),
      );
      await p.goto("/");
      await p.locator('[data-action="coop-menu"]').click();
    }
    await a.locator("#coop-player-name").fill("Alice");
    await a.locator('[data-action="coop-new"]').click();
    const code = (await a.locator(".lobby-room strong").innerText()).trim();
    await b.locator("#coop-player-name").fill("Basile");
    await b.locator("#coop-code").fill(code);
    await b.locator('[data-action="coop-join"]').click();
    await expect(a.locator('[data-lobby-choose="north"]')).toBeEnabled();
    await a.locator('[data-lobby-choose="north"]').click();
    await expect(b.locator('[data-lobby-choose="north"]')).toBeDisabled();
    await b.locator('[data-lobby-choose="knight"]').click();
    for (const variant of ["animals", "standards", "bases"]) {
      await a.locator("select[data-pawn-variant]").selectOption(variant);
      await expect(b.locator(".shared-faction-lobby")).toHaveAttribute(
        "data-pawn-variant",
        variant,
      );
      await expect
        .poll(() =>
          a
            .locator(".pawn-model img")
            .evaluateAll((imgs) =>
              imgs.every(
                (el) =>
                  (el as HTMLImageElement).complete &&
                  (el as HTMLImageElement).naturalWidth > 0,
              ),
            ),
        )
        .toBe(true);
      for (const p of [a, b])
        await expect(p.locator("[data-lobby-next]")).toBeEnabled();
    }
    for (const f of ["north", "knight"]) {
      await expect(
        a.locator(`.faction-${f} .faction-group-art g`),
      ).toHaveAttribute("clip-path", `url(#faction-art-${f})`);
    }
    await a.screenshot({ path: "artifacts/cloudflare-faction-selection.png" });
    expect(errors).toEqual([]);
  } finally {
    await ca.close();
    await cb.close();
  }
});
