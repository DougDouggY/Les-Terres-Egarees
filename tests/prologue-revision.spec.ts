import { test, expect } from "@playwright/test";
test("rencontre réelle : avertissement, approche visible, sauvetage conservé et cinq sorties des ruines", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.goto("/");
  const data = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    s.chapter1.started = true;
    s.chapter1.completed = [
      "prologue",
      "arrival-1",
      "arrival-2",
      "ruins-1",
      "ruins-2",
    ];
    s.events = ["storm", "horde"];
    const n = s.units.find((u: any) => u.id === "p1b"),
      k = s.units.find((u: any) => u.id === "p2b");
    const c = E.map.find(
      (c: any) =>
        c.walk &&
        c.y > E.village.entry.y &&
        E.distance(c, E.village.entry) <= 5 &&
        E.cell(c.x + 2, c.y)?.walk &&
        E.los(c, { x: c.x + 2, y: c.y }),
    );
    Object.assign(n, { x: c.x, y: c.y });
    Object.assign(k, { x: c.x + 2, y: c.y });
    s.common = {
      round: 1,
      index: 0,
      queue: [
        n.id,
        ...s.units.filter((u: any) => u.id !== n.id).map((u: any) => u.id),
      ],
    };
    s.active = 1;
    E.visibility(s);
    E.encounter(s);
    const m = s.chapter1.meeting;
    if (!m) throw Error("Rencontre non déclenchée");
    localStorage.setItem("lte-save", E.encode(s));
    return {
      n,
      k,
      endpoint: E.map[m.heroRoute.at(-1)],
      duration: E.rescueDuration(m),
      impact:
        600 +
        (m.enemyRoute.length - 1) * E.MEETING_STEP_MS +
        350 +
        (m.heroRoute.length - 1) * E.MEETING_STEP_MS +
        250,
      other: s.units
        .filter((u: any) => u.owner !== 0 && u.id !== n.id)
        .map((u: any) => ({ id: u.id, x: u.x, y: u.y })),
    };
  });
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  const dialog = page.locator('[data-story-scene="meeting"]'),
    board = page.locator("#story-map");
  await expect(dialog).toBeVisible();
  await expect(page.locator("#chapter-overlay")).toHaveAttribute(
    "data-ready",
    "true",
  );
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  const next = async () => {
    await page.clock.fastForward(6000);
    await page.clock.runFor(32);
    await page.locator("[data-story-next]").click();
  };
  await next();
  await next();
  await expect(dialog).toHaveAttribute("data-story-line", "2");
  await expect(
    page.locator('[data-portrait-unit="chapter-ambush"]'),
  ).toHaveCount(0);
  await page.clock.fastForward(6000);
  await page.clock.runFor(32);
  await expect(page.locator(".chapter-text")).toContainText("Derrière vous");
  await page.locator("[data-story-next]").click();
  await expect(dialog).toHaveAttribute("data-story-line", "3");
  await page.clock.runFor(900);
  await expect(
    page.locator('[data-portrait-unit="chapter-ambush"]'),
  ).toBeVisible();
  await expect(page.locator(".chapter-speech")).toBeHidden();
  const pose = JSON.parse((await board.getAttribute("data-story-positions"))!);
  expect(
    pose.some((u: any) => u.id === "chapter-ambush" && u.animation === "move"),
  ).toBe(true);
  for (const p of data.other) {
    const u = pose.find((u: any) => u.id === p.id);
    expect([u.x, u.y]).toEqual([p.x, p.y]);
  }
  await page.clock.fastForward(Math.max(1, data.impact - 900 + 120));
  await expect(page.locator(".chapter-screen")).toHaveClass(/rescue-impact/);
  await page.screenshot({ path: "/tmp/prologue-rescue-impact.png" });
  await page.clock.fastForward(data.duration - data.impact + 300);
  await expect(dialog).toHaveAttribute("data-story-line", "4");
  await page.clock.runFor(50);
  const after = JSON.parse((await board.getAttribute("data-story-positions"))!);
  const rescuer = after.find((u: any) => u.id === data.n.id);
  expect([rescuer.x, rescuer.y]).toEqual([data.endpoint.x, data.endpoint.y]);
  await next();
  await next();
  await expect(dialog).toHaveAttribute("data-story-line", "6");
  await page.clock.runFor(1200);
  const first = (await board.getAttribute("data-story-actors"))!;
  expect(first).toContain("sanctuary-0");
  expect(first).not.toContain("sanctuary-4");
  await page.clock.fastForward(10000);
  expect(
    (await board.getAttribute("data-story-actors"))!
      .split(",")
      .filter((id) => id.startsWith("sanctuary-")),
  ).toHaveLength(5);
  await page.screenshot({ path: "/tmp/prologue-ruins-wave.png" });
  await page.locator("[data-story-next]").click();
  await expect(page.locator("#map")).toBeVisible();
  await page.clock.resume();
});
test("niveau : les gains restent visibles après l’animation", async ({
  page,
}) => {
  await page.goto("/");
  await page.clock.install();
  await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const { levelRows, animateLevelGains } = await import(
      String("/src/ui/level-gains.ts")
    );
    const u = E.createCampaign(["north", "knight"]).units[0];
    document.querySelector("#app")!.innerHTML =
      `<section id="gains">${levelRows(u, { strength: u.strength - 1, agility: u.agility - 1 }, { strength: 1, agility: 1 })}<button disabled>Continuer</button></section>`;
    const root = document.querySelector<HTMLElement>("#gains")!;
    void animateLevelGains(root).then(
      () => (root.querySelector("button")!.disabled = false),
    );
  });
  await page.clock.fastForward(12000);
  await page.clock.fastForward(6000);
  await page.clock.runFor(32);
  await expect(page.locator("#gains")).toHaveAttribute(
    "data-level-final",
    "true",
  );
  await expect(
    page.locator('[data-level-stat="strength"] .stat-gain'),
  ).toBeVisible();
  await expect(
    page.locator('[data-level-stat="agility"] .stat-gain'),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continuer", exact: true }),
  ).toBeEnabled();
});

test("ennemi caché : le clic droit conserve la case atteinte et le déplacement engagé", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const data = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    s.chapter1.started = true;
    s.chapter1.completed = [...E.chapterScenes];
    s.merged = true;
    const a = s.units.find((u: any) => u.id === "p1a"),
      ally = s.units.find((u: any) => u.id === "p2a"),
      b = s.units.find((u: any) => u.owner === 0);
    s.units = [a, ally, b];
    s.events = ["meeting", "sanctuary-guards", "storm", "horde"];
    const c = E.map.find(
      (c: any) =>
        c.x > 12 &&
        c.x < E.W - 5 &&
        c.y > 10 &&
        c.y < 28 &&
        c.walk &&
        [1, 2, 3, 4].every((dx) => E.cell(c.x + dx, c.y)?.walk) &&
        E.los(c, { x: c.x + 4, y: c.y }),
    );
    Object.assign(a, { x: c.x, y: c.y, vision: 1, move: 5 });
    Object.assign(b, { x: c.x + 3, y: c.y });
    Object.assign(ally, { x: 51, y: 35 });
    s.common = { round: 1, index: 0, queue: [a.id, ally.id, b.id] };
    s.active = 1;
    E.visibility(s);
    s.players[0].camera = { x: c.x - 5, y: c.y - 4 };
    localStorage.setItem("lte-save", E.encode(s));
    return { id: a.id, enemy: b.id, x: c.x, y: c.y };
  });
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  const board = page.locator("#map");
  await expect(board).toBeVisible();
  await expect.poll(() => board.getAttribute("data-view-cols")).not.toBeNull();
  const click = async (x: number, y: number) => {
    await page.waitForFunction(() => {
      const c = document.querySelector<HTMLCanvasElement>("#map");
      return (
        c &&
        Number(c.dataset.viewCols) > 0 &&
        Number(c.dataset.viewRows) > 0 &&
        Number.isFinite(Number(c.dataset.cameraX))
      );
    });
    const p = await board.evaluate(
      (c: HTMLCanvasElement, { x, y }) => {
        const r = c.getBoundingClientRect();
        return {
          x:
            r.x +
            ((x + 0.5 - Number(c.dataset.cameraX)) * r.width) /
              Number(c.dataset.viewCols),
          y:
            r.y +
            ((y + 0.5 - Number(c.dataset.cameraY)) * r.height) /
              Number(c.dataset.viewRows),
        };
      },
      { x, y },
    );
    await page.mouse.click(p.x, p.y);
  };
  await expect(page.locator(`[data-initiative="${data.enemy}"]`)).toHaveCount(
    0,
  );
  await click(data.x, data.y);
  await click(data.x + 2, data.y);
  await expect(
    page.locator(`[data-initiative="${data.enemy}"]`).first(),
  ).toBeVisible();
  await expect(board).toHaveAttribute("data-moving-unit", "");
  await page.mouse.click(800, 650, { button: "right" });
  await page.keyboard.press("Escape");
  await page.locator('[data-action="save"]').click();
  await page
    .getByLabel("Nom de la sauvegarde", { exact: true })
    .fill("Brume verrouillée");
  await page
    .getByRole("button", { name: "Créer une sauvegarde", exact: true })
    .click();
  const back = await page.evaluate(() =>
    JSON.parse(
      JSON.parse(localStorage.getItem("lte-manual-saves-v1")!).slots[0].payload,
    ),
  );
  const actor = back.units.find((u: any) => u.id === data.id);
  expect([actor.x, actor.y]).toEqual([data.x + 2, data.y]);
  expect(back.committedMove).toBe(data.id);
});
