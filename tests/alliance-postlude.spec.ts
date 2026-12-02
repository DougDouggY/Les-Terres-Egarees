import { test, expect, type Page } from "@playwright/test";
import type { Unit } from "../src/game/types";
import { unlockEditor } from "./editor-navigation";
async function open(p: Page) {
  await p.goto("/");
  await unlockEditor(p);
  await p.locator(".test-hub > summary").click();
  await p.locator('[data-action="alliance-review"]').click();
  await expect(p.locator(".alliance-postlude")).toBeVisible();
}
async function pick(p: Page, owner: number, i: number) {
  await p
    .locator(`[data-owner="${owner}"]`)
    .dragTo(p.locator(`[data-recruit="c2-recruit-${i}"]`));
  await expect(
    p.locator(`[data-recruit="c2-recruit-${i}"] .assigned-pawn`),
  ).toBeVisible();
}
test("recrutement plein écran : dix volontaires proches, fiches, trois choix chacun et réserve", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  const bounds = await page.locator(".postlude-map").boundingBox();
  expect(bounds!.width).toBe(page.viewportSize()!.width);
  expect(bounds!.height).toBe(page.viewportSize()!.height);
  await expect(page.locator("[data-recruit]")).toHaveCount(10);
  expect(await page.locator("[data-army-unit]").count()).toBeGreaterThan(0);
  await page.locator('[data-recruit="c2-recruit-1"]').click();
  await expect(
    page.locator(".inspection-sheet .character-sheet"),
  ).toBeVisible();
  await expect(page.locator(".inspection-sheet")).toContainText("5");
  await page
    .locator('.inspection-sheet [data-action="character-tab"]')
    .first()
    .click();
  await expect(page.locator(".inspection-sheet")).toContainText("Inventaire");
  await page.locator("[data-inspect-close]").click();
  await page.locator('[data-recruit="c2-recruit-1"]').hover();
  expect(
    await page
      .locator('[data-recruit="c2-recruit-1"]')
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgba(0, 0, 0, 0)");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/lte-recruitment-fullscreen.png" });
  for (const i of [0, 1, 2]) await pick(page, 1, i);
  for (const i of [3, 4, 5]) await pick(page, 2, i);
  const pawn = await page.locator(".assigned-pawn").first().boundingBox();
  const person = await page
    .locator('[data-recruit="c2-recruit-0"]')
    .boundingBox();
  expect(pawn!.width).toBeLessThan(person!.width * 0.55);
  await page.locator('[data-ready="1"]').click();
  await page.locator('[data-ready="2"]').click();
  await expect(page.locator(".resistance-standard")).toHaveCount(4);
  await expect(page.locator(".assigned-pawn")).toHaveCount(6);
  await page.locator('[data-advance="1"]').click();
  await page.locator('[data-advance="2"]').click();
  await page.locator("[data-alliance-name]").fill("Les Veilleurs");
  await page.locator("[data-propose]").click();
  await expect(page.locator(".postlude-controls")).toContainText(
    "Château des Veilleurs",
  );
  await page.locator('[data-ready="1"]').click();
  await page.locator('[data-ready="2"]').click();
  await page.locator('[data-advance="1"]').click();
  await page.locator('[data-advance="2"]').click();
  await expect(page.locator(".summary-screen")).toBeVisible();
  const state = await page.evaluate(async () => {
    const M = await import(String("/src/main.ts"));
    return M.cooperativeSessionStatus().snapshot;
  });
  expect(state.allianceName).toBe("Les Veilleurs");
  expect(
    [...state.units, ...(state.armyReserve ?? [])].filter((u: Unit) =>
      u.id.startsWith("c2-recruit-"),
    ),
  ).toHaveLength(6);
  await page.locator('[data-action="army"]').click();
  await expect(page.locator(".army-management")).toBeVisible();
  await page.locator('[data-army-toggle="c2-recruit-0"]').click();
  await expect(page.locator('[data-army-toggle="c2-recruit-0"]')).toHaveText(
    "Déployer",
  );
  await page.locator('[data-army-toggle="c2-recruit-0"]').click();
  await expect(page.locator('[data-army-toggle="c2-recruit-0"]')).toHaveText(
    "Mettre en réserve",
  );
  expect(errors).toEqual([]);
});
test("Le Plan : réparations et règles maintenues dans l’éditeur", async ({
  page,
}) => {
  await page.goto("/");
  await unlockEditor(page);
  await page.locator('[data-action="narrative-plan"]').click();
  await page.locator('[data-plan-id="3"]').click();
  await expect(page.locator(".castle-repair-preview img")).toHaveCount(2);
  for (const img of await page.locator(".castle-repair-preview img").all())
    expect(
      await img.evaluate((im: HTMLImageElement) =>
        im.decode().then(() => im.naturalWidth),
      ),
    ).toBeGreaterThan(1000);
  await page.locator('[data-plan-id="4"]').click();
  await expect(page.locator("#plan-during")).toHaveValue(/35/);
  await page.locator('[data-plan-id="6"]').click();
  await expect(page.locator("#plan-during")).toHaveValue(/70/);
});
test("deux onglets : choix exclusifs, trois recrues chacun et nom synchronisé", async ({
  page: a,
  context,
}) => {
  await context.addInitScript(() =>
    localStorage.setItem("lte-coop-local-only", "true"),
  );
  await open(a);
  await a.locator('.alliance-postlude [data-action="coop-menu"]').click();
  await a.locator('[data-action="coop-host"]').click();
  await a.locator("#coop-player-name").fill("Alice");
  await a.locator('[data-action="coop-current"]').click();
  const code = (await a.locator(".coop-code").innerText()).trim();
  const b = await context.newPage();
  await b.goto("/");
  await b.locator('[data-action="coop-menu"]').click();
  await b.locator('[data-action="coop-join-menu"]').click();
  await b.locator("#coop-player-name").fill("Basile");
  await b.locator("#coop-code").fill(code);
  await b.locator('[data-action="coop-join"]').click();
  for (const p of [a, b])
    await expect(p.locator(".alliance-postlude")).toBeVisible();
  await expect(a.locator('[data-owner="2"]')).toBeDisabled();
  await expect(b.locator('[data-owner="1"]')).toBeDisabled();
  for (const [p, owner, ids] of [
    [a, 1, [0, 1, 2]],
    [b, 2, [3, 4, 5]],
  ] as const)
    for (const i of ids) {
      await pick(p, owner, i);
      for (const tab of [a, b])
        await expect(
          tab.locator(`[data-recruit="c2-recruit-${i}"] .assigned-pawn`),
        ).toBeVisible();
    }
  await a.locator('[data-ready="1"]').click();
  await expect(b.locator('[data-ready="1"]')).toContainText("Prêt");
  await b.locator('[data-ready="2"]').click();
  for (const p of [a, b])
    await expect(p.locator(".resistance-standard")).toHaveCount(4);
  await a.locator('[data-advance="1"]').click();
  await b.locator('[data-advance="2"]').click();
  for (const p of [a, b])
    await expect(p.locator("[data-alliance-name]")).toBeVisible();
  await b.locator("[data-alliance-name]").fill("Les Passagers");
  await b.locator("[data-propose]").click();
  await expect(a.locator("[data-alliance-name]")).toHaveValue("Les Passagers");
  await a.locator('[data-ready="1"]').click();
  await b.locator('[data-ready="2"]').click();
  for (const p of [a, b])
    await expect(p.locator(".postlude-dialogue")).toContainText(
      "Les Passagers",
    );
  await a.locator('[data-advance="1"]').click();
  await b.locator('[data-advance="2"]').click();
  for (const p of [a, b]) {
    await expect(p.locator(".summary-screen")).toBeVisible();
    await p.locator('[data-action="army"]').click();
  }
  await expect(a.locator('[data-army-toggle="c2-recruit-3"]')).toBeDisabled();
  await b.locator('[data-army-toggle="c2-recruit-3"]').click();
  for (const p of [a, b])
    await expect(p.locator('[data-army-toggle="c2-recruit-3"]')).toHaveText(
      "Déployer",
    );
  await b.locator('[data-army-toggle="c2-recruit-3"]').click();
  for (const p of [a, b])
    await expect(p.locator('[data-army-toggle="c2-recruit-3"]')).toHaveText(
      "Mettre en réserve",
    );
});
