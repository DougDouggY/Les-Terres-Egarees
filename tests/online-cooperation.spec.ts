import type { AutomaticSave } from "../src/game/automatic-saves";
import { completeIntroduction } from "./introduction-flow";
import { test, expect, chromium, type Page } from "@playwright/test";
async function status(p: Page) {
  return p.evaluate(async () => {
    const entry = Array.from(document.scripts).find(
      (script) =>
        script.type === "module" &&
        new URL(script.src, location.href).pathname === "/src/main.ts",
    );
    return (
      await import(String(entry?.src ?? "/src/main.ts"))
    ).cooperativeSessionStatus();
  });
}
async function prepareHost(
  p: Page,
  story: boolean | "shared" | "combat" | "undo" | "meeting" | "vote" = false,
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
    if (story === "vote") {
      E.beginForestChapter(s);
      E.finishForestScene(s, "c1-captain");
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
    const canvas = a.locator("#map");
    const clickTile = async (x: number, y: number) => {
      const box = (await canvas.boundingBox())!;
      const { cameraX, cameraY, viewCols, viewRows } = await canvas.evaluate(
        (el) => el.dataset,
      );
      await canvas.click({
        position: {
          x: ((x + 0.5 - Number(cameraX)) * box.width) / Number(viewCols),
          y: ((y + 0.5 - Number(cameraY)) * box.height) / Number(viewRows),
        },
      });
    };
    await clickTile(11, 10);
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

test("relais : coupure, place réservée, actualisations et reprise de l’hôte", async ({
  browser,
}, testInfo) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext();
  const a = await ca.newPage(),
    b = await cb.newPage();
  const third = await browser.newContext();
  const intruder = await third.newPage();
  try {
    await cb.addInitScript(() => {
      const Socket = window.WebSocket;
      window.WebSocket = class extends Socket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols);
          Object.assign(window, { closeTestSocket: () => this.close() });
        }
      };
    });
    const code = await prepareHost(a, false, true);
    await join(b, code, true);
    await expect(b.locator("#map")).toBeVisible();
    await waitUnit(a, "p1a");
    await expect
      .poll(async () => (await status(b)).snapshot?.common.index)
      .toBe(1);
    await cb.setOffline(true);
    await b.evaluate(() => (window as any).closeTestSocket());
    await expect(a.locator(".coop-banner")).toHaveAttribute(
      "data-connected",
      "false",
    );
    await expect
      .poll(async () => (await status(a)).snapshot.common.index)
      .toBe(1);
    await cb.setOffline(false);
    await expect(b.locator(".coop-banner")).toHaveAttribute(
      "data-connected",
      "true",
    );
    await expect.poll(async () => (await status(b)).pending).toBe(false);
    await waitUnit(b, "p2a");
    await expect
      .poll(async () => (await status(a)).snapshot.common.index)
      .toBe(2);

    await b.close();
    await expect(a.locator(".coop-banner")).toHaveAttribute(
      "data-connected",
      "false",
    );
    await intruder.goto("/");
    const rejection = await intruder.evaluate(async (code) => {
      const { gameBuild } = await import(String("/src/network/recovery.ts"));
      const relay = new WebSocket(
        `ws://127.0.0.1:9000/rooms/${code}?role=guest&build=${gameBuild}&member=${crypto.randomUUID()}`,
        ["lte-coop", `lte-seat-${crypto.randomUUID()}`],
      );
      return new Promise((resolve) => {
        relay.onmessage = ({ data }) => resolve(JSON.parse(data).message);
      });
    }, code);
    expect(rejection).toContain("place est réservée");

    const resumed = await cb.newPage();
    await resumed.goto("/");
    await expect(resumed.locator("#map")).toBeVisible();
    await resumed.reload();
    await expect(resumed.locator("#map")).toBeVisible();
    await a.reload();
    await expect(a.locator("#map")).toBeVisible();
    await expect
      .poll(async () => (await status(resumed)).revision)
      .toBe((await status(a)).revision);
    const canonical = (await status(a)).snapshot;
    expect((await status(resumed)).snapshot.units).toEqual(canonical.units);
    expect((await status(resumed)).snapshot.playerNames).toEqual([
      "Alice",
      "Basile",
    ]);
    const checkpoints = await a.evaluate(async () =>
      (await import(String("/src/game/automatic-saves.ts"))).automaticSaves(),
    );
    expect(
      checkpoints.filter(
        ({ scope }: AutomaticSave) => scope === `coop:${code}:1`,
      ),
    ).toHaveLength(3);
    await resumed.evaluate(async () => {
      const entry = document.querySelector<HTMLScriptElement>(
        'script[type="module"][src*="/src/main.ts"]',
      )!;
      const M = await import(String(entry.src));
      const damaged = M.cooperativeSessionStatus().snapshot;
      damaged.units.find((u: any) => u.id === "p1a").hp = 1;
      M.applyCooperativeSnapshot(damaged, 2);
    });
    expect(
      (await status(resumed)).snapshot.units.find((u: any) => u.id === "p1a")
        .hp,
    ).toBe(1);
    await resumed.locator("#map").focus();
    await resumed.keyboard.press("Escape");
    await resumed.locator('[data-action="resync"]').click({ timeout: 5000 });
    await expect(resumed.locator(".pause-menu")).toHaveCount(0);
    expect((await status(resumed)).snapshot.units).toEqual(
      (await status(a)).snapshot.units,
    );
    await resumed.locator("#map").focus();
    await resumed.keyboard.press("Escape");
    const downloaded = resumed.waitForEvent("download");
    await resumed.locator('[data-action="diagnostic"]').click();
    const report = await downloaded;
    const path = testInfo.outputPath("diagnostic.json");
    await report.saveAs(path);
    const { readFile } = await import("node:fs/promises");
    const raw = await readFile(path, "utf8");
    expect(JSON.parse(raw)).toMatchObject({
      role: "invité",
      save: { campaign: { version: 1 } },
    });
    const { token, member } = await resumed.evaluate(() =>
      JSON.parse(localStorage.getItem("lte-coop-recovery")!),
    );
    expect(raw).not.toContain(token);
    expect(raw).not.toContain(member);
  } finally {
    await third.close();
    await ca.close();
    await cb.close();
  }
});

test("relais : versions différentes refusées, votes et confirmations asynchrones sauvegardés", async ({
  browser,
}) => {
  const independent = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const a = await browser.newPage(),
    b = await independent.newPage();
  try {
    const code = await prepareHost(a, "vote", true);
    await b.goto("http://127.0.0.1:5173/");
    const rejection = await b.evaluate(async (code) => {
      const relay = new WebSocket(
        `ws://127.0.0.1:9000/rooms/${code}?role=guest&build=1111111&member=${crypto.randomUUID()}`,
        ["lte-coop", `lte-seat-${crypto.randomUUID()}`],
      );
      return new Promise((resolve) => {
        relay.onmessage = ({ data }) => resolve(JSON.parse(data).message);
      });
    }, code);
    expect(rejection).toContain("Versions différentes");
    // This context uses a separately launched browser process.
    await b.locator('[data-action="coop-menu"]').click();
    await b.locator('[data-action="coop-join-menu"]').click();
    await b.locator("#coop-player-name").fill("Basile");
    await b.locator(".coop-server-settings summary").click();
    await b.locator("#coop-relay").fill("http://127.0.0.1:9000");
    await b.locator("#coop-code").fill(code);
    await b.locator('[data-action="coop-join"]').click();

    async function movePawn(page: Page, owner: number, answer: number) {
      const pawn = page.locator(`[data-vote-player="${owner}"]`);
      const box = (await page
        .locator(`[data-scale-drop="${answer}"]`)
        .boundingBox())!;
      await pawn.hover();
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6, {
        steps: 10,
      });
      await page.mouse.up();
    }
    const confirm = "[data-patrol-confirm]";
    await expect(a.locator(confirm)).toBeDisabled();
    await expect(b.locator(confirm)).toBeDisabled();
    await movePawn(a, 1, 0);
    await expect(b.locator(".scale-vote")).toHaveAttribute("data-balance", "1");
    await expect(b.locator(confirm)).toBeDisabled();
    await movePawn(b, 2, 0);
    await expect(a.locator(confirm)).toBeEnabled();
    await a.locator(confirm).click({ timeout: 5000 });
    await expect(a.locator(confirm)).toBeDisabled();
    await expect(b.locator(confirm)).toBeEnabled();
    await b.locator(confirm).click({ timeout: 5000 });
    for (const p of [a, b])
      await expect(
        p.locator('[data-story-scene="c1-travelers"]'),
      ).toBeVisible();
    await expect
      .poll(async () =>
        a.evaluate(async () => {
          const { automaticSaves } = await import(
            String("/src/game/automatic-saves.ts")
          );
          return automaticSaves().some(({ payload }: AutomaticSave) => {
            const saved = JSON.parse(payload);
            return (
              saved.chapter1?.pending?.id === "c1-travelers" &&
              saved.forestChapter?.votes?.[1] === "travelers"
            );
          });
        }),
      )
      .toBe(true);
  } finally {
    await a.close();
    await independent.close();
  }
});

test("chapitre III coop : départ, voyage, château, installation et nouveau salon", async ({
  browser,
}) => {
  test.setTimeout(150000);
  const ca = await browser.newContext(),
    cb = await browser.newContext();
  const a = await ca.newPage(),
    b = await cb.newPage();
  const hostSaved = async (slot: string) => {
    await a.locator('[data-action="coop-menu"]').click();
    await a.locator('[data-action="coop-host"]').click();
    await a.locator("#coop-player-name").fill("Alice");
    await a.locator(".coop-server-settings summary").click();
    await a.locator("#coop-local-only").setChecked(false);
    await a.locator("#coop-relay").fill("http://127.0.0.1:9000");
    await a.locator('[data-action="coop-load"]').click();
    await a.locator(slot).first().click();
    return (await a.locator(".coop-code").innerText()).trim();
  };
  try {
    await a.goto("/");
    await a.evaluate(async () => {
      const fixture = await import(
        String("/tests/fixtures/chapter3-campaign.ts")
      );
      const E = await import(String("/src/engine.ts"));
      localStorage.setItem(
        "lte-save",
        E.encode(fixture.chapterThreeFixture(false)),
      );
    });
    const room = await hostSaved('[data-slot-legacy="lte-save"]');
    await join(b, room, true);
    await expect(a.locator('[data-postlude-stage="departure"]')).toBeVisible();
    await expect(b.locator('[data-postlude-stage="departure"]')).toBeVisible();
    await a.locator('[data-advance="1"]').click();
    await expect(a.locator('[data-advance="1"]')).toBeDisabled();
    await b.locator('[data-advance="2"]').click();
    for (const p of [a, b])
      await expect(p.locator('[data-leg="c3-arrival"]')).toBeVisible();
    await expect(b.locator("[data-world-continue]")).toBeEnabled();
    await expect(b.locator('[data-leg="c3-arrival"]')).toHaveAttribute(
      "data-hour",
      "12",
    );
    await b.locator("[data-world-continue]").click();
    await expect(b.locator('[data-action="castle-continue"]')).toBeDisabled();
    await a.locator("[data-world-continue]").click();
    for (const p of [a, b])
      await expect(p.locator('[data-chapter-three="arrival"]')).toBeVisible();
    await a.locator('[data-action="castle-continue"]').click();
    await b.locator('[data-action="castle-continue"]').click();
    for (const p of [a, b]) {
      await expect(p.locator('#map[data-map-id="castle"]')).toBeVisible();
      await expect(p.locator("#map")).toHaveAttribute(
        "data-terrain-ready",
        "true",
      );
    }
    await expect
      .poll(async () => {
        const current = (await status(a)).snapshot;
        return current.units.find(
          (u: any) => u.id === current.common.queue[current.common.index],
        )?.owner;
      })
      .toBeGreaterThan(0);
    const current = (await status(a)).snapshot;
    expect(current.units.some((u: any) => u.id === "c2-flayer-0")).toBe(false);
    expect(
      current.resistanceRoster.some((u: any) => u.id === "c2-flayer-0"),
    ).toBe(true);
    const actor = current.units.find(
      (u: any) => u.id === current.common.queue[current.common.index],
    );
    // Exercise the combat engine through each room without requiring a full-length manual battle.
    const narrator = actor?.owner === 2 ? b : a;
    await narrator.evaluate(async () => {
      const main = await import(
        String(
          document.querySelector<HTMLScriptElement>(
            'script[type="module"][src*="/src/main.ts"]',
          )!.src,
        )
      );
      const E = await import(String("/src/engine.ts"));
      const castle = await import(String("/src/game/chapter3.ts"));
      const plan = await import(String("/src/data/plan-maps.ts"));
      const { snapshot: s, owner } = main.cooperativeSessionStatus();
      const attacker = s.units.find((u: any) => u.owner === owner && u.leader)!;
      const moveNextTo = (cells: number[]) => {
        const index = cells.find(
          (k) =>
            E.map[k].walk &&
            !s.units.some(
              (u: any) =>
                u.id !== attacker.id && u.hp > 0 && E.key(u.x, u.y) === k,
            ),
        );
        if (index === undefined) throw Error("Aucun accès au test");
        Object.assign(attacker, { x: E.map[index].x, y: E.map[index].y });
      };
      for (const door of plan.castlePlan.doors) {
        moveNextTo(
          plan
            .objectCells(plan.castlePlan, door)
            .flatMap((k: number) => plan.neighbors(plan.castlePlan, k)),
        );
        if (!castle.breakCastleDoor(s, attacker, door.x, door.y))
          throw Error("Porte non ouverte");
      }
      attacker.hp = attacker.maxHp;
      for (const foe of s.units.filter((u: any) => u.owner === 0)) {
        moveNextTo(plan.neighbors(plan.castlePlan, E.key(foe.x, foe.y)));
        foe.range = 0;
        foe.parryPoints = 0;
        const original = Object.fromEntries(
          [
            "equipment",
            "campUnarmed",
            "activeWeaponId",
            "strength",
            "accuracy",
            "minRange",
            "range",
          ].map((key) => [key, attacker[key]]),
        );
        Object.assign(attacker, {
          equipment: undefined,
          campUnarmed: false,
          activeWeaponId: "sword",
          strength: 100,
          accuracy: 1000,
          minRange: 1,
          range: 1,
        });
        for (let attempt = 0; foe.hp > 0 && attempt < 20; attempt++) {
          const result = E.resolve(s, attacker, foe);
          for (const strike of result.strikes) E.applyStrike(s, strike);
          E.applyXp(s, result);
        }
        Object.assign(attacker, original);
        if (foe.hp > 0)
          throw Error(
            `Affrontement de test non résolu : ${foe.id} (${foe.hp} PV)`,
          );
      }
      castle.checkCastleVictory(s);
      if (s.chapter3.stage !== "installation")
        throw Error("Victoire non détectée");
      main.applyCooperativeSnapshot(s, owner);
    });
    for (const p of [a, b])
      await expect(
        p.locator('[data-chapter-three="installation"]'),
      ).toBeVisible();
    await a.locator('[data-action="castle-continue"]').click();
    await b.locator('[data-action="castle-continue"]').click();
    for (const p of [a, b]) {
      await expect(
        p.getByRole("heading", { name: "Un nouveau foyer" }),
      ).toBeVisible();
      await expect(p.locator(".castle-world")).toContainText(
        "Château des Veilleurs",
      );
      await expect
        .poll(async () =>
          p.evaluate(async () => {
            const saves = (
              await import(String("/src/game/automatic-saves.ts"))
            ).automaticSaves();
            return saves.some(
              ({ payload }: AutomaticSave) =>
                JSON.parse(payload).chapter3?.nextChapter === 4,
            );
          }),
        )
        .toBe(true);
    }
    await b.locator('[data-action="save"]').click();
    await b.getByLabel("Nom de la sauvegarde").fill("Château sécurisé");
    await b.getByRole("button", { name: "Créer une sauvegarde" }).click();
    await expect(b.locator(".save-slots")).toContainText("Château sécurisé");
    await b.locator("[data-slot-close]").click();
    await b.locator(".coop-banner").click();
    await b.locator('[data-action="coop-leave"]').click();
    await a.locator(".coop-banner").click();
    await a.locator('[data-action="coop-leave"]').click();
    const restarted = await hostSaved('[data-slot-auto="0"]');
    await join(b, restarted, true);
    for (const p of [a, b])
      await expect(
        p.getByRole("heading", { name: "Fin du chapitre III" }),
      ).toBeVisible();
  } finally {
    await ca.close();
    await cb.close();
  }
});
