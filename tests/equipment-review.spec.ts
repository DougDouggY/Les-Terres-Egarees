import { test, expect } from "@playwright/test";
test("butin du prologue : choix réel, validation et icônes séparées sans erreur navigateur", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    E.beginPrologue(s);
    s.scene = null;
    delete s.chapter1.pending;
    s.chapter1.completed = [...E.chapterScenes];
    s.events = ["meeting", "sanctuary-guards"];
    s.merged = true;
    const a = s.units.find((u: any) => u.id === "p1a");
    a.x = 10;
    a.y = 10;
    a.carriedWeapons = ["axe_shield"];
    a.activeWeaponId = "axe_shield";
    const foe = E.makeClassUnit(
      "equipment-foe",
      0,
      1,
      "man_at_arms",
      "Garde",
      11,
      10,
    );
    foe.hp = 0;
    s.units = s.units.filter((u: any) => u.owner !== 0);
    s.units.push(foe);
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
    s.equipmentSalvage = [
      { actor: a.id, enemy: foe.id, items: [{ id: "axe_shield", uses: 12 }] },
    ];
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
  });
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  const loot = page.locator("[data-camp-loot]");
  await expect(loot).toBeVisible();
  await expect(loot.locator('[data-item-icon="axe"]')).toBeVisible();
  await expect(loot.locator('[data-item-icon="round_shield"]')).toBeVisible();
  await loot.locator('input[value="0"]').check();
  await loot.getByRole("button", { name: "Valider", exact: true }).click();
  await expect(loot).toHaveCount(0);
  await expect(page.locator("#map")).toBeVisible();
  await page
    .locator('.initiative-entry[data-action="focus-p1a"]')
    .first()
    .click();
  await expect(
    page.locator('.character-sheet [data-action="character-item-spare-0"]'),
  ).toContainText("Hache");
  await expect(
    page.locator(
      '.character-sheet [data-action="character-item-spare-0"] [data-item-icon="round_shield"]',
    ),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({ path: "artifacts/equipment-balance-inventory.png" });
});
