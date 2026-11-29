import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, cls = "raider") {
  await page.goto("/");
  await page.evaluate(async (cls) => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    E.beginPrologue(s);
    s.scene = null;
    delete s.chapter1.pending;
    s.chapter1.completed = ["prologue", "arrival-1", "arrival-2"];
    s.events = ["meeting", "sanctuary-guards"];
    s.merged = true;
    const a = s.units.find((u: any) => u.id === "p1a");
    E.assignClass(a, cls);
    a.x = 10;
    a.y = 10;
    a.potions = 1;
    s.units = s.units.filter((u: any) => u.owner !== 0);
    s.units.push(
      E.makeClassUnit("visible-enemy", 0, 1, "man_at_arms", "Garde", 11, 10),
    );
    s.common = {
      round: 1,
      index: 0,
      queue: [
        a.id,
        ...s.units
          .filter((u: any) => u.id !== a.id && u.hp > 0)
          .map((u: any) => u.id),
      ],
    };
    s.active = 1;
    E.upgradeCampaignEquipment(s);
    E.beginTrophyJournal(s, "browser-proof");
    E.trophyEvent(s, "critical", 1, 1);
    s.players.forEach((p: any) => {
      p.camera = { x: 5, y: 6 };
      p.explored = E.map.map((_: any, k: number) => k);
      p.visible = p.explored;
    });
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
  }, cls);
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator("#map")).toBeVisible();
}
async function openHero(page: Page) {
  await page
    .locator('.initiative-entry[data-action="focus-p1a"]')
    .first()
    .click();
  await expect(page.locator(".character-sheet")).toHaveAttribute(
    "data-character-unit",
    "p1a",
  );
}
test("inventaire physique : quatre objets, changement d’arme et deux mains cohérentes", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await fixture(page);
  await openHero(page);
  const rows = page.locator(".physical-inventory button");
  await expect(rows).toHaveCount(4);
  await expect(rows.filter({ hasText: "Hache" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Épée" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Bouclier rond" })).toHaveCount(1);
  await rows.filter({ hasText: "Épée" }).click();
  await page.locator('[data-action^="gear-equip-0:"]').click();
  await expect(page.locator(".gear-hands")).toHaveCount(0);
  await expect(page.locator(".physical-inventory .equipped-item")).toHaveCount(
    2,
  );
  await expect(
    page.locator('.physical-inventory [data-item-kind="sword"]'),
  ).toHaveAttribute("data-equipped", "true");
  await expect(
    page.locator('.physical-inventory [data-item-kind="round_shield"]'),
  ).toHaveAttribute("data-equipped", "true");
  await expect(
    page.locator('.physical-inventory [data-item-kind="axe"]'),
  ).toHaveAttribute("data-equipped", "false");
  await page.screenshot({ path: "artifacts/physical-inventory.png" });
  await page.locator('[data-action="character-tab"]').first().click();
  const meters = page.locator(".character-stat-meter");
  await expect(meters).toHaveCount(4);
  const r = await meters.first().boundingBox();
  expect(r!.height).toBeGreaterThan(120);
  expect(r!.width).toBeLessThan(70);
  const liquid = await meters.first().locator("i").boundingBox();
  expect(liquid!.height).toBeGreaterThan(0);
  await page.screenshot({ path: "artifacts/illustrated-statistics.png" });
  expect(errors).toEqual([]);
});
test("trophées : accueil, spoilers masqués, options, menu Échap et reset confirmé", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator('[data-action="trophies"]').click();
  const menu = page.getByRole("dialog", { name: "Trophées", exact: true });
  await expect(menu).toBeVisible();
  await expect(menu.getByText("La relève", { exact: true })).toHaveCount(0);
  await expect(menu.getByText(/Recruter Géraud/)).toHaveCount(0);
  expect(await menu.locator(".trophy-card").count()).toBeGreaterThanOrEqual(70);
  await menu.getByLabel("Filtrer les trophées").selectOption("earned");
  await expect(menu.locator(".trophy-card")).toHaveCount(0);
  await menu.getByLabel("Filtrer les trophées").selectOption("all");
  await menu.locator("[data-trophy-close]").first().click();
  await page.locator('[data-action="options"]').click();
  await page.locator('.modal [data-action="trophies"]').click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.keyboard.press("Escape");
  await fixture(page);
  await page.keyboard.press("Escape");
  await page.locator('.pause-menu [data-action="trophies"]').click();
  await expect(menu.locator(".trophy-card.unlocked")).not.toHaveCount(0);
  await menu.locator("[data-trophy-reset]").click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(menu.locator(".trophy-card.unlocked")).not.toHaveCount(0);
  const save = await page.evaluate(() => localStorage.getItem("lte-save"));
  await menu.locator("[data-trophy-reset]").click();
  await confirm
    .getByRole("button", { name: "Confirmer la réinitialisation", exact: true })
    .click();
  await expect(menu).toBeVisible();
  await expect(menu.locator(".trophy-card")).toHaveCount(84);
  await expect(menu.locator(".trophy-card.unlocked")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("lte-save"))).toBe(
    save,
  );
  await expect(menu).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({
    path: "artifacts/trophies-collection.png",
    animations: "disabled",
  });
  await page.reload();
  await page.locator('[data-action="trophies"]').click();
  await expect(menu.locator(".trophy-card.unlocked")).toHaveCount(0);
});
test("bâton unique de sorcière et inventaire lisible sur petit écran", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await fixture(page, "sorcerer");
  await openHero(page);
  const rows = page.locator(".physical-inventory button");
  await expect(rows.filter({ hasText: "Bâton de sorcier" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Magie offensive" })).toHaveCount(0);
  await page.screenshot({ path: "artifacts/staff-inventory-small.png" });
});
