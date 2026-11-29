import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, wreck = false) {
  await page.goto("/");
  const data = await page.evaluate(async (wreck) => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    E.beginPrologue(s);
    s.scene = null;
    delete s.chapter1.pending;
    s.chapter1.completed = [...E.chapterScenes];
    s.events = ["meeting", "sanctuary-guards"];
    s.merged = true;
    const a = s.units.find((u: any) => u.id === "p1a"),
      b = s.units.find((u: any) => u.id === "p2a");
    s.units = s.units.filter((u: any) => u.owner !== 0);
    if (!wreck)
      s.units.push(
        E.makeClassUnit("review-enemy", 0, 1, "spearman", "Garde", 11, 10),
      );
    const enemy = s.units.find((u: any) => u.id === "review-enemy");
    if (enemy) enemy.agility = 0;
    a.x = wreck ? E.arrivalFootprints[0].x : 10;
    a.y = wreck ? E.arrivalFootprints[0].y : 10;
    b.x = 50;
    b.y = 33;
    s.common = {
      round: 1,
      index: 0,
      queue: [
        a.id,
        b.id,
        ...s.units
          .filter((u: any) => u.id !== a.id && u.id !== b.id)
          .map((u: any) => u.id),
      ],
    };
    s.active = 1;
    s.players.forEach((p: any) => {
      p.visible = E.map.map((_: any, k: number) => k);
      p.explored = p.visible;
      p.camera = { x: Math.max(0, a.x - 5), y: Math.max(0, a.y - 4) };
    });
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
    return { a, b };
  }, wreck);
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator("#map")).toBeVisible();
  return data;
}
async function clickCell(page: Page, x: number, y: number) {
  await expect
    .poll(() => page.locator("#map").getAttribute("data-view-cols"))
    .not.toBeNull();
  const p = await page.locator("#map").evaluate(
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
}
test("accueil regroupé et factions sur toute la largeur à 1920 pixels", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Carte du chapitre 2", exact: true }),
  ).toBeHidden();
  await page.getByText("Tests et aperçus", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Carte du chapitre 2", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Nouvelle partie/ }).click();
  await page.getByRole("button", { name: "Jouer solo", exact: true }).click();
  const box = (await page.locator(".creator-parties").boundingBox())!;
  expect(box.width).toBeGreaterThan(1850);
  const parties = await page.locator(".creator-party").all();
  for (const p of parties)
    expect((await p.boundingBox())!.width).toBeGreaterThan(900);
  await page.screenshot({ path: "/tmp/review-factions-full.png" });
});
test("initiative : recentrage, fiche conservée, onglet et déplacement du cadre", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { a, b } = await fixture(page);
  await page
    .locator(`.initiative-entry[data-action="focus-${a.id}"]`)
    .first()
    .click();
  const sheet = page.locator(".character-sheet");
  await expect(sheet).toHaveAttribute("data-character-unit", a.id);
  await page.locator('[data-action="character-tab"]').first().click();
  await expect(sheet).toHaveAttribute("data-character-tab", "stats");
  await expect(sheet.locator('[role="meter"]')).toHaveCount(4);
  await expect(sheet.locator(".character-stat-number")).toHaveCount(
    a.parryPoints ? 4 : 3,
  );
  // Reveal the distant ally through the real initiative arrows.
  for (
    let i = 0;
    i < 8 &&
    !(await page
      .locator(`.initiative-entry[data-action="focus-${b.id}"]`)
      .first()
      .isVisible());
    i++
  )
    await page.getByLabel("Initiative suivante", { exact: true }).click();
  await page
    .locator(`.initiative-entry[data-action="focus-${b.id}"]`)
    .first()
    .click({ force: true });
  await expect(sheet).toHaveAttribute("data-character-unit", b.id);
  await expect(sheet).toHaveAttribute("data-character-tab", "stats");
  expect(
    Number(await page.locator("#map").getAttribute("data-camera-x")),
  ).toBeGreaterThan(30);
  const strip = (await page.locator(".initiative-window").boundingBox())!,
    eye = (await page.locator(".initiative-eye").boundingBox())!;
  expect(strip.height).toBeGreaterThanOrEqual(130);
  expect(eye.y).toBeGreaterThanOrEqual(strip.y + strip.height);
  const panel = page.locator(".character-window"),
    before = (await panel.boundingBox())!;
  await page.mouse.move(before.x + 4, before.y + 20);
  await page.mouse.down();
  await page.mouse.move(before.x - 100, before.y - 50, { steps: 6 });
  await page.mouse.up();
  const after = (await panel.boundingBox())!;
  expect(
    Math.abs(after.x - before.x) + Math.abs(after.y - before.y),
  ).toBeGreaterThan(50);
  await page.screenshot({ path: "/tmp/review-sheet-stats.png" });
  await page.locator('[data-action="character-tab"]').first().click();
  await expect(sheet.locator(".character-item-list > *")).toHaveCount(4);
});
test("prologue réel commencé : Fouiller disponible, un gain et activation consommée", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { a, b } = await fixture(page, true);
  await clickCell(page, a.x, a.y);
  await clickCell(page, a.x, a.y);
  await expect(
    page.getByRole("button", { name: "Fouiller", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fouiller", exact: true }).click();
  await expect(
    page.locator(`.initiative-entry.current [data-initiative="${b.id}"]`),
  ).toHaveCount(1);
  await page.mouse.click(800, 650, { button: "right" });
  await expect(
    page.locator(`.initiative-entry.current [data-initiative="${b.id}"]`),
  ).toHaveCount(1);
});

test("prévision : hauteur accrue et libellés lisibles", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const { a } = await fixture(page);
  await clickCell(page, a.x, a.y);
  await clickCell(page, 11, 10);
  const forecast = page.locator(".fe-forecast");
  await expect(forecast).toBeVisible();
  const box = (await forecast.boundingBox())!;
  expect(box.height).toBeGreaterThan(500);
  expect(
    await forecast
      .locator(".fe-stat-grid > span")
      .first()
      .evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  const multiplier = forecast.locator(".forecast-double").first();
  await expect(multiplier).toHaveText("×2");
  expect(
    await multiplier.evaluate((e) =>
      Number.parseFloat(getComputedStyle(e).fontSize),
    ),
  ).toBeGreaterThanOrEqual(18);
  expect(await multiplier.evaluate((e) => getComputedStyle(e).position)).toBe(
    "absolute",
  );
  await page.screenshot({ path: "/tmp/review-forecast.png" });
});
