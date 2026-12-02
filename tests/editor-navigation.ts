import { expect, type Page } from "@playwright/test";
export async function unlockEditor(page: Page) {
  if (await page.locator(".editor-screen").isVisible()) return;
  await page.locator('[data-action="editor-menu"]').click();
  const gate = page.locator(".editor-gate");
  if (await gate.isVisible()) {
    await gate.locator("input").fill("B");
    await gate.getByRole("button", { name: "Ouvrir", exact: true }).click();
  }
  await expect(page.locator(".editor-screen")).toBeVisible();
}
