import { test, expect } from "@playwright/test";
import { completeIntroduction, completeDeparture } from "./introduction-flow";
test("départs inversés et téléphone : décors complets, héros visibles, aucune révélation avant validation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Nouvelle partie/ }).click();
  await page.getByRole("button", { name: "Jouer solo", exact: true }).click();
  await page.locator('[data-action="faction-1-knight"]').click();
  await page.getByRole("button", { name: /Créer nos personnages/ }).click();
  await page.locator("#hero-name-1").fill("élise de Brume");
  await expect(page.locator("#hero-name-1")).toHaveValue("Élise de Brume");
  await page.locator("#hero-gender-1").selectOption("female");
  await completeIntroduction(page, 0, "knight", "C10", ["ysilde"]);
  await completeIntroduction(page, 1, "north", "V02", ["bryn", "runa"]);
  await completeDeparture(page, "knight");
  await completeDeparture(page, "north");
  const { saveIntroduction } = await import("./introduction-flow");
  const saved = await saveIntroduction(page);
  expect(saved.factions).toEqual(["knight", "north"]);
  expect(saved.units.filter((u: any) => u.owner !== 0)).toHaveLength(5);
  expect(saved.portraits.assignments.p1a).toBe("C10");
  expect(saved.portraits.assignments.p2a).toBe("V02");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("ordinateur : création pleine largeur, deux introductions et bandage unique par équipe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /Nouvelle partie/ }).click();
  await page.getByRole("button", { name: "Jouer solo", exact: true }).click();
  await page.getByRole("button", { name: /Créer nos personnages/ }).click();
  const config = await page.locator(".expedition-creator").boundingBox();
  expect(config!.width).toBeGreaterThan(1400);
  await completeIntroduction(page, 0, "north", "V02", ["bryn", "runa"]);
  await page.locator("#hero-gender-2").selectOption("female");
  await completeIntroduction(page, 1, "knight", "C10", ["ysilde"]);
  await completeDeparture(page, "north");
  await completeDeparture(page, "knight");
  const { saveIntroduction } = await import("./introduction-flow");
  const saved = await saveIntroduction(page);
  for (const owner of [1, 2])
    expect(
      saved.units
        .filter((u: any) => u.owner === owner)
        .reduce((n: number, u: any) => n + u.potions, 0),
    ).toBe(1);
});
