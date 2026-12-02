import { test, expect } from "@playwright/test";
import { unlockEditor } from "./editor-navigation";
test("accueil : Solo, Coop, trophées, options et éditeur protégé", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".title-actions > button")).toHaveText([
    "Solo",
    "Coop",
    "Trophées",
    "Options",
    "Éditeur",
  ]);
  await expect(page.locator(".test-hub")).toHaveCount(0);
  await expect(page.locator('[data-action="narrative-plan"]')).toHaveCount(0);
  await page.locator('[data-action="editor-menu"]').click();
  await page.locator(".editor-gate input").fill("b");
  await page.locator('.editor-gate button[type="submit"]').click();
  await expect(page.locator('.editor-gate [role="status"]')).toContainText(
    "incorrect",
  );
  await page.locator(".editor-gate input").fill("B");
  await page.locator('.editor-gate button[type="submit"]').click();
  await expect(page.locator(".editor-screen")).toBeVisible();
  await page.locator('[data-action="title"]').click();
  await page.locator('[data-action="new"]').click();
  await expect(page.locator(".solo-menu")).toContainText("Tab");
  await expect(page.locator('.solo-menu [data-action="solo"]')).toHaveText(
    "Nouvelle partie",
  );
  await expect(page.locator('.solo-menu [data-action="continue"]')).toHaveText(
    "Charger une partie",
  );
  await page.locator('[data-action="title"]').click();
  await page.locator('[data-action="coop-menu"]').click();
  await expect(page.locator('[data-action="coop-host"]')).toBeVisible();
  await expect(page.locator('[data-action="coop-join-menu"]')).toBeVisible();
  await expect(page.locator('[data-action="coop-new"]')).toHaveCount(0);
  await page.locator('[data-action="coop-host"]').click();
  await expect(page.locator('[data-action="coop-new"]')).toHaveText(
    "Nouvelle partie",
  );
  await expect(page.locator('[data-action="coop-load"]')).toHaveText(
    "Charger une partie coop",
  );
  await page.locator('.coop-dialog [data-action="coop-menu"]').click();
  await page.locator('[data-action="coop-join-menu"]').click();
  await expect(page.locator("#coop-code")).toBeVisible();
});
test("solo : charger une sauvegarde et alterner les deux équipes avec Tab", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const s = E.createCampaign(["north", "knight"]);
    E.beginPrologue(s);
    s.scene = null;
    delete s.chapter1.pending;
    s.chapter1.completed = ["prologue", "arrival-1", "arrival-2"];
    s.phase = "battle";
    s.active = 1;
    localStorage.setItem("lte-save", E.encode(s));
  });
  await page.locator('[data-action="new"]').click();
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator("#map")).toBeVisible();
  const active = () =>
    page.evaluate(async () => {
      const M = await import(String("/src/main.ts"));
      return M.cooperativeSessionStatus().snapshot.active;
    });
  expect(await active()).toBe(1);
  await page.keyboard.press("Tab");
  await expect.poll(active).toBe(2);
  await page.keyboard.press("Tab");
  await expect.poll(active).toBe(1);
});
