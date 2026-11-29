import { test, expect, type Page } from "@playwright/test";
async function fixture(page: Page, cls: string) {
  await page.goto("/");
  await page.evaluate(async (cls) => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    E.beginPrologue(s);
    s.scene = null;
    delete s.chapter1.pending;
    s.chapter1.completed = [...E.chapterScenes];
    s.events = ["meeting", "sanctuary-guards"];
    s.merged = true;
    const a = s.units.find((u: any) => u.id === "p1a");
    E.assignClass(a, cls);
    a.x = 10;
    a.y = 10;
    a.potions = 1;
    s.units = s.units.filter((u: any) => u.owner !== 0);
    s.units.push(
      E.makeClassUnit("logos-enemy", 0, 1, "man_at_arms", "Garde", 11, 10),
    );
    s.common = {
      round: 1,
      index: 0,
      queue: [
        a.id,
        ...s.units.filter((u: any) => u.id !== a.id).map((u: any) => u.id),
      ],
    };
    s.active = 1;
    E.upgradeCampaignEquipment(s);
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
  await page
    .locator('.initiative-entry[data-action="focus-p1a"]')
    .first()
    .click();
  await expect(page.locator(".physical-inventory")).toBeVisible();
}
test("inventaire : seul l’équipement porté est coloré, sans libellés des mains", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [cls, count] of [
    ["nordic_blade", 1],
    ["raider", 2],
    ["drengr", 2],
    ["hunter", 1],
  ] as const) {
    await fixture(page, cls);
    await expect(
      page.locator(".physical-inventory .equipped-item"),
    ).toHaveCount(count);
    await expect(page.locator(".gear-hands")).toHaveCount(0);
    await expect(page.locator(".character-sheet")).not.toContainText("Main 1");
    await expect(page.locator(".character-sheet")).not.toContainText("Main 2");
    const rows = page.locator(
      '.physical-inventory [data-item-kind="sword"],.physical-inventory [data-item-kind="axe"],.physical-inventory [data-item-kind="bow"]',
    );
    await rows.first().click();
    await expect(
      page
        .locator(".gear-actions")
        .getByRole("button", { name: "Ranger", exact: true }),
    ).toHaveCount(0);
  }
  await fixture(page, "raider");
  await page.locator('.physical-inventory [data-item-kind="sword"]').click();
  const sword = page.locator('.physical-inventory [data-item-kind="sword"]');
  await expect(sword).toHaveAttribute("data-equipped", "false");
  expect(
    await sword.evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toBe("none");
  await page.locator('[data-action^="gear-equip-0:"]').click();
  await expect(
    page.locator('.physical-inventory [data-item-kind="sword"]'),
  ).toHaveAttribute("data-equipped", "true");
  await expect(
    page.locator('.physical-inventory [data-item-kind="axe"]'),
  ).toHaveAttribute("data-equipped", "false");
  await page.screenshot({
    path: "artifacts/inventory-equipped-highlight.png",
    animations: "disabled",
  });
  expect(errors).toEqual([]);
});
test("dernière arme : annulation sans perte puis abandon confirmé ; remplacement automatique sinon", async ({
  page,
}) => {
  await fixture(page, "nordic_blade");
  await page
    .locator(".gear-actions")
    .getByRole("button", { name: "Jeter", exact: true })
    .click();
  const dialog = page.getByRole("alertdialog", {
    name: "Jeter la dernière arme",
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("n’aura plus d’arme");
  await dialog.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(
    page.locator('.physical-inventory [data-item-kind="sword"]'),
  ).toHaveCount(1);
  await page
    .locator(".gear-actions")
    .getByRole("button", { name: "Jeter", exact: true })
    .click();
  await expect(dialog).toBeVisible();
  await page.screenshot({
    path: "artifacts/inventory-last-weapon-confirmation.png",
    animations: "disabled",
  });
  await dialog
    .getByRole("button", { name: "Jeter quand même", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator('.physical-inventory [data-item-kind="sword"]'),
  ).toHaveCount(0);
  await expect(page.locator(".physical-inventory .equipped-item")).toHaveCount(
    0,
  );
  await fixture(page, "raider");
  await page
    .locator(".gear-actions")
    .getByRole("button", { name: "Jeter", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator('.physical-inventory [data-item-kind="axe"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('.physical-inventory [data-item-kind="sword"]'),
  ).toHaveAttribute("data-equipped", "true");
});
test("84 logos : paliers distincts, silhouettes noires et points d’interrogation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator('[data-action="trophies"]').click();
  const menu = page.getByRole("dialog", { name: "Trophées", exact: true });
  await expect(menu).toBeVisible();
  await expect(menu.locator(".trophy-art")).toHaveCount(84);
  await page.evaluate(async () => {
    const A = await import(String("/src/ui/trophy-art.ts")),
      D = await import(String("/src/data/trophies.ts"));
    await Promise.all(
      [
        ...new Set(D.trophyDefinitions.map((t: any) => A.trophyRegion(t).url)),
      ].map(
        (url: any) =>
          new Promise<void>((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve();
            i.onerror = () => reject(Error(url));
            i.src = url;
          }),
      ),
    );
  });
  const secret = menu.locator('[data-secret="true"]').first();
  await expect(secret.locator(".trophy-question")).toHaveText("?");
  await expect(secret.locator(".trophy-art-image")).toHaveCount(0);
  expect(
    await secret
      .locator(".trophy-art-silhouette")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(0, 0, 0)");
  expect(
    await secret
      .locator(".trophy-art-silhouette")
      .evaluate((el) => getComputedStyle(el).maskImage),
  ).toContain("trophy-atlas-story");
  const positions = [];
  for (const n of [10, 100, 500, 1000]) {
    const icon = menu.locator(
      `[data-trophy-id="kills-sans-${n}"] .trophy-art-image`,
    );
    positions.push(
      await icon.evaluate((el) => getComputedStyle(el).backgroundPosition),
    );
    expect(
      await icon.evaluate((el) => getComputedStyle(el).backgroundImage),
    ).toContain("trophy-atlas-factions");
  }
  expect(new Set(positions).size).toBe(4);
  await page.screenshot({
    path: "artifacts/trophies-generated-hidden.png",
    animations: "disabled",
  });
  await menu
    .locator('[data-trophy-id="kills-sans-10"]')
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "artifacts/trophies-generated-factions.png",
    animations: "disabled",
  });
  expect(errors).toEqual([]);
});
