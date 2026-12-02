import { completeIntroduction } from "./introduction-flow";
import { test, expect, type Page } from "@playwright/test";
async function status(p: Page) {
  return p.evaluate(async () =>
    (await import(String("/src/main.ts"))).cooperativeSessionStatus(),
  );
}
async function prepareHost(
  p: Page,
  story: boolean | "shared" | "combat" | "undo" | "meeting" = false,
  relay = false,
) {
  await p.goto("/");
  await p.evaluate(async (story) => {
    const E = await import(String("/src/engine.ts"));
    let s = E.createCampaign(["north", "knight"]);
    E.beginPrologue(s);
    if (story && story !== "combat" && story !== "undo") {
      s.chapter1.pending = { id: "arrival-1", owner: 1, page: 0 };
      s.scene = "chapter1:arrival-1";
    } else {
      s.scene = null;
      delete s.chapter1.pending;
      s.chapter1.completed = ["prologue", "arrival-1", "arrival-2"];
      s.units.find((u: any) => u.id === "p1a").x = 10;
      s.units.find((u: any) => u.id === "p1a").y = 10;
      s.units.find((u: any) => u.id === "p2a").x = 14;
      s.units.find((u: any) => u.id === "p2a").y = 10;
      s.common = {
        round: 1,
        index: 0,
        queue: [
          "p1a",
          "p2a",
          ...s.units
            .filter((u: any) => !["p1a", "p2a"].includes(u.id))
            .map((u: any) => u.id),
        ],
      };
      s.initiativeVersion = 2;
    }
    if (story === "undo") {
      s.chapter1.started = true;
      s.chapter1.complete = true;
      s.merged = true;
      s.common.index = 1;
      s.units = s.units.filter((u: any) => u.owner !== 0 || u.id === "e2");
    }
    if (story === "shared") {
      const { createChapterTwoReview } = await import(
        String("/src/game/chapter-two-review.ts")
      );
      s = createChapterTwoReview("storm");
      for (let n = 0; n < 40 && s.chapter1.pending?.id !== "c2-cave"; n++) {
        const id = s.chapter1.pending.id;
        while (s.chapter1.pending?.id === id) E.advanceChapterLine(s);
      }
    }
    if (story === "meeting") {
      const { createMeeting } = await import(
        String("/src/game/prologue-meeting.ts")
      );
      const n = s.units.find((u: any) => u.id === "p1a")!,
        k = s.units.find((u: any) => u.id === "p2a")!;
      const cells = E.map.filter(
        (c: any) => c.walk && E.distance(c, E.village.entry) <= 4,
      );
      Object.assign(n, { x: cells[0].x, y: cells[0].y });
      const dest = cells.find(
        (c: any) => E.distance(c, n) === 2 && E.los(c, n),
      )!;
      Object.assign(k, { x: dest.x, y: dest.y });
      s.merged = false;
      s.chapter1.completed = ["prologue", "arrival-1", "arrival-2"];
      s.chapter1.pending = { id: "meeting", owner: 1, page: 0 };
      s.scene = "chapter1:meeting";
      s.chapter1.meeting = createMeeting(s, { north: n, knight: k });
    }
    if (story === "combat") {
      s.merged = true;
      s.events = ["meeting", "sanctuary-guards"];
      s.units = s.units.filter((u: any) => ["p1a", "p2a"].includes(u.id));
      const foe = E.makeClassUnit(
        "network-foe",
        0,
        1,
        "man_at_arms",
        "Garde",
        11,
        10,
      );
      foe.hp = foe.maxHp = 100;
      foe.strength = 1;
      s.units.push(foe);
      s.common = { round: 1, index: 0, queue: ["p1a", "p2a", foe.id] };
    }
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
  }, story);
  await p.locator('[data-action="coop-menu"]').click();
  await p.locator('[data-action="coop-host"]').click();
  await p.locator("#coop-player-name").fill("Alice");
  await p.locator(".coop-server-settings summary").click();
  await p.locator("#coop-local-only").setChecked(!relay);
  if (relay) {
    await p.locator("#coop-relay").fill("http://127.0.0.1:9000");
  }
  await p.locator('[data-action="coop-load"]').click();
  await p.locator('[data-slot-legacy="lte-save"]').click();
  return (await p.locator(".coop-code").innerText()).trim();
}
async function join(p: Page, code: string, relay = false) {
  await p.goto("/");
  await p.locator('[data-action="coop-menu"]').click();
  await p.locator('[data-action="coop-join-menu"]').click();
  await p.locator("#coop-player-name").fill("Basile");
  await p.locator(".coop-server-settings summary").click();
  await p.locator("#coop-local-only").setChecked(!relay);
  if (relay) {
    await p.locator("#coop-relay").fill("http://127.0.0.1:9000");
  }
  await p.locator("#coop-code").fill(code);
  await p.locator('[data-action="coop-join"]').click();
  await expect(p.locator('.coop-banner[data-connected="true"]')).toBeVisible();
}
async function waitUnit(p: Page, id: string) {
  await p
    .locator(`.initiative-entry[data-action="focus-${id}"]`)
    .first()
    .click();
  await p.locator('[data-action="close-unit"]').click();
  const canvas = p.locator("#map"),
    box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(p.locator('[data-action="wait"]')).toBeVisible();
  await p.locator('[data-action="wait"]').click();
}
for (const relay of [false, true])
  test(`salon réel : ${relay ? "relais Cloudflare entre deux sessions" : "deux onglets"}, contrôle et alternance`, async ({
    browser,
  }) => {
    const ca = await browser.newContext(),
      cb = relay ? await browser.newContext() : ca;
    if (relay) {
      await ca.addInitScript(() => {
        Object.defineProperty(window, "BroadcastChannel", { value: undefined });
      });
      await cb.addInitScript(() => {
        Object.defineProperty(window, "BroadcastChannel", { value: undefined });
      });
    }
    const a = await ca.newPage(),
      b = await cb.newPage();
    const errors: string[] = [];
    a.on("pageerror", (e) => errors.push(e.message));
    b.on("pageerror", (e) => errors.push(e.message));
    try {
      const code = await prepareHost(a, false, relay);
      await join(b, code, relay);
      for (const p of [a, b]) await expect(p.locator("#map")).toBeVisible();
      expect((await status(a)).snapshot.active).toBe(1);
      expect((await status(b)).snapshot.active).toBe(2);
      await expect(b.locator('[data-action="wait"]')).toHaveCount(0);
      await waitUnit(a, "p1a");
      await expect
        .poll(async () => (await status(b)).snapshot.common.index)
        .toBe(1);
      await waitUnit(b, "p2a");
      await expect
        .poll(async () => (await status(a)).snapshot.common.index)
        .toBe(2);
      await expect.poll(async () => (await status(b)).pending).toBe(false);
      const sa = (await status(a)).snapshot,
        sb = (await status(b)).snapshot;
      expect(sa.units.map((u: any) => [u.id, u.hp, u.xp, u.x, u.y])).toEqual(
        sb.units.map((u: any) => [u.id, u.hp, u.xp, u.x, u.y]),
      );
      await b.screenshot({
        path: `artifacts/coop-${relay ? "relay" : "tabs"}.png`,
      });
      await b.locator(".coop-banner").click();
      await b.locator('[data-action="coop-leave"]').click();
      await expect(a.locator(".coop-banner")).toContainText(/pause/);
      expect(errors).toEqual([]);
    } finally {
      await ca.close();
      if (relay) await cb.close();
    }
  });
async function readScene(p: Page, id: string) {
  for (
    let n = 0;
    n < 180 && (await p.locator(`[data-story-scene="${id}"]`).count());
    n++
  ) {
    const button = p.locator("[data-story-next]");
    if (await button.isEnabled()) await button.click();
    await p.waitForTimeout(70);
  }
  await expect(p.locator(`[data-story-scene="${id}"]`)).toHaveCount(0);
}
test("dialogues personnels simultanés : chacun lit sa faction, combat après les deux fins", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    a = await context.newPage(),
    b = await context.newPage();
  try {
    const code = await prepareHost(a, true);
    await join(b, code);
    await expect(a.locator('[data-story-scene="arrival-1"]')).toBeVisible();
    await expect(b.locator('[data-story-scene="arrival-2"]')).toBeVisible();
    await readScene(a, "arrival-1");
    await expect(a.locator(".partner-wait")).toBeVisible();
    await expect(b.locator('[data-story-scene="arrival-2"]')).toHaveAttribute(
      "data-story-line",
      "0",
    );
    expect((await status(a)).snapshot.chapter1.pending.id).toBe("arrival-1");
    await readScene(b, "arrival-2");
    for (const p of [a, b]) await expect(p.locator("#map")).toBeVisible();
  } finally {
    await context.close();
  }
});
test("dialogue commun : lecture indépendante, pas de réinitialisation par l’acquittement du partenaire", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    a = await context.newPage(),
    b = await context.newPage();
  try {
    const code = await prepareHost(a, "shared");
    await join(b, code);
    for (const p of [a, b])
      await expect(p.locator('[data-story-scene="c2-cave"]')).toHaveAttribute(
        "data-story-line",
        "0",
      );
    await a.locator("[data-story-next]").click();
    await a.locator("[data-story-next]").click();
    await expect(a.locator('[data-story-scene="c2-cave"]')).toHaveAttribute(
      "data-story-line",
      "1",
    );
    await expect(b.locator('[data-story-scene="c2-cave"]')).toHaveAttribute(
      "data-story-line",
      "0",
    );
    // Preserve this exact DOM node and local page when the faster reader finishes.
    await b.evaluate(
      () =>
        ((window as any).__readingNode =
          document.querySelector(".chapter-dialogue")),
    );
    await readScene(a, "c2-cave");
    await expect(a.locator(".partner-wait")).toBeVisible();
    expect(
      await b.evaluate(
        () =>
          (window as any).__readingNode ===
          document.querySelector(".chapter-dialogue"),
      ),
    ).toBe(true);
    expect((await status(b)).snapshot.chapter1.pending.id).toBe("c2-cave");
    await readScene(b, "c2-cave");
    for (const p of [a, b])
      await expect(p.locator('[data-story-scene="c2-visitors"]')).toBeVisible();
  } finally {
    await context.close();
  }
});

test("combat partagé : animation chez le partenaire, PV et XP appliqués une seule fois", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    a = await context.newPage(),
    b = await context.newPage();
  const errors: string[] = [];
  for (const p of [a, b]) p.on("pageerror", (e) => errors.push(e.message));
  try {
    const code = await prepareHost(a, "combat");
    await join(b, code);
    await a
      .locator('.initiative-entry[data-action="focus-p1a"]')
      .first()
      .click();
    await a.locator('[data-action="close-unit"]').click();
    const canvas = a.locator("#map"),
      box = (await canvas.boundingBox())!;
    await expect(canvas).toHaveAttribute("data-view-cols", /[1-9]/);
    const cols = Number(await canvas.getAttribute("data-view-cols"));
    await canvas.click({
      position: { x: box.width / 2 + box.width / cols, y: box.height / 2 },
    });
    await a.locator('[data-action="confirm-attack-network-foe"]').click();
    await expect(b.locator(".remote-combat canvas")).toBeVisible();
    const sizes = [];
    for (const p of [a, b]) {
      const stage = await p.locator(".game-duel").boundingBox();
      const viewport = p.viewportSize()!;
      expect(stage!.width).toBeLessThanOrEqual(viewport.width);
      expect(stage!.height).toBeLessThanOrEqual(viewport.height);
      sizes.push(stage!.width);
    }
    expect(Math.abs(sizes[0] - sizes[1])).toBeLessThan(2);
    await expect(a.locator('[data-action="close-reward"]')).toBeVisible();
    await a.locator('[data-action="close-reward"]').click();
    await expect
      .poll(async () => (await status(b)).snapshot.common.index)
      .toBe(1);
    await expect(b.locator(".remote-combat")).toHaveCount(0);
    const sa = (await status(a)).snapshot,
      sb = (await status(b)).snapshot;
    expect(sa.units.map((u: any) => [u.id, u.hp, u.xp, u.level])).toEqual(
      sb.units.map((u: any) => [u.id, u.hp, u.xp, u.level]),
    );
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("arrière-plan : un onglet gelé plus de trente secondes reste dans le salon Cloudflare", async ({
  browser,
}) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext(),
    a = await ca.newPage(),
    b = await cb.newPage();
  let cdp: Awaited<ReturnType<typeof cb.newCDPSession>> | undefined;
  try {
    const code = await prepareHost(a, false, true);
    await join(b, code, true);
    await expect.poll(async () => !!(await status(b)).snapshot).toBe(true);
    cdp = await cb.newCDPSession(b);
    await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
    await a.waitForTimeout(35000);
    await expect.poll(async () => (await status(a)).connected).toBe(true);
    await cdp.send("Page.setWebLifecycleState", { state: "active" });
    await b.bringToFront();
    await expect.poll(async () => (await status(b)).connected).toBe(true);
    await waitUnit(a, "p1a");
    await expect
      .poll(async () => (await status(b)).snapshot.common.index)
      .toBe(1);
    await waitUnit(b, "p2a");
    await expect
      .poll(async () => (await status(a)).snapshot.common.index)
      .toBe(2);
  } finally {
    await cdp
      ?.send("Page.setWebLifecycleState", { state: "active" })
      .catch(() => {});
    await ca.close();
    await cb.close();
  }
});

test("déplacement coop : l’invité peut annuler deux mouvements ordinaires sans les publier", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    a = await context.newPage(),
    b = await context.newPage();
  try {
    const code = await prepareHost(a, "undo");
    await join(b, code);
    const initial = (await status(b)).snapshot.units.find(
      (u: any) => u.id === "p2a",
    );
    for (let attempt = 0; attempt < 2; attempt++) {
      await b.locator('[data-action="focus-p2a"]').first().click();
      await b.locator('[data-action="close-unit"]').click();
      const target = await b.evaluate(async () => {
        const E = await import(String("/src/engine.ts"));
        const M = await import(String("/src/main.ts"));
        const s = M.cooperativeSessionStatus().snapshot,
          u = s.units.find((u: any) => u.id === "p2a");
        return E.map.find(
          (c: any) =>
            c.walk &&
            E.distance(c, u) === 1 &&
            !E.at(s, c.x, c.y) &&
            E.path(s, u, c.x, c.y),
        );
      });
      const canvas = b.locator("#map"),
        box = (await canvas.boundingBox())!;
      const cols = Number(await canvas.getAttribute("data-view-cols"));
      const tile = box.width / cols;
      await canvas.click({
        position: {
          x: box.width / 2 + (target.x - initial.x) * tile,
          y: box.height / 2 + (target.y - initial.y) * tile,
        },
      });
      await expect
        .poll(async () => {
          const u = (await status(b)).snapshot.units.find(
            (u: any) => u.id === "p2a",
          );
          return [u.x, u.y];
        })
        .toEqual([target.x, target.y]);
      expect(
        (await status(a)).snapshot.units.find((u: any) => u.id === "p2a").x,
      ).toBe(initial.x);
      await canvas.click({
        button: "right",
        position: { x: box.width * 0.8, y: box.height * 0.8 },
      });
      await expect
        .poll(async () => {
          const u = (await status(b)).snapshot.units.find(
            (u: any) => u.id === "p2a",
          );
          return [u.x, u.y];
        })
        .toEqual([initial.x, initial.y]);
    }
  } finally {
    await context.close();
  }
});

test("sauvetage coop : vues distinctes jusqu’à la fin des deux lectures", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    a = await context.newPage(),
    b = await context.newPage();
  try {
    const code = await prepareHost(a, "meeting");
    await join(b, code);
    await expect(a.locator("#story-map")).toHaveAttribute(
      "data-perspective",
      "1",
    );
    await expect(b.locator("#story-map")).toHaveAttribute(
      "data-perspective",
      "2",
    );
    expect((await status(a)).snapshot.merged).toBe(false);
    await readScene(a, "meeting");
    await expect(a.locator(".partner-wait")).toBeVisible();
    expect((await status(b)).snapshot.merged).toBe(false);
    await expect(b.locator("#story-map")).toHaveAttribute(
      "data-perspective",
      "2",
    );
    await readScene(b, "meeting");
    await expect.poll(async () => (await status(a)).snapshot.merged).toBe(true);
    const end = (await status(b)).snapshot;
    expect(end.players[0].visible).toEqual(end.players[1].visible);
  } finally {
    await context.close();
  }
});
