import { test, expect } from "@playwright/test";

test("parchemin : parcours complet, brume, pause, zoom et aucun changement de sauvegarde", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const saved = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const save = E.encode(E.createCampaign(["north", "knight"]));
    localStorage.setItem("lte-save", save);
    return save;
  });
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="world-journey-trial"]').click();
  const root = page.locator(".journey-preview");
  await expect(root).toHaveAttribute("data-chapter", "prologue");
  await page
    .locator(".journey-atlas")
    .evaluate((im: HTMLImageElement) => im.decode());
  await expect(page.locator(".journey-chapters [data-journey-to]")).toHaveCount(
    14,
  );
  await expect(page.locator('[data-journey-pin="13"]')).toBeHidden();
  await page.locator("[data-journey-speed]").selectOption("0.5");
  await page.locator("[data-journey-next]").click();
  await page.waitForTimeout(100);
  await page.locator("[data-journey-pause]").click();
  const flag = page.locator(".journey-banner").first(),
    position = await flag.getAttribute("style");
  await page.waitForTimeout(180);
  expect(await flag.getAttribute("style")).toBe(position);
  await page.locator("[data-journey-speed]").selectOption("8");
  await page.locator("[data-journey-pause]").click();
  await expect(root).toHaveAttribute("data-chapter", "1");
  await expect(page.locator(".journey-banner")).toHaveCount(2);
  await page.locator('.journey-chapters [data-journey-to="4"]').click();
  await expect(root).toHaveAttribute("data-chapter", "4");
  await expect(root).toHaveAttribute("data-separated", "true");
  await page.screenshot({ path: "/tmp/lte-world-split.png" });
  await page.locator('.journey-chapters [data-journey-to="7"]').click();
  await expect(root).toHaveAttribute("data-chapter", "7");
  await expect(root).toHaveAttribute("data-separated", "false");
  await page.locator("[data-journey-all]").click();
  await expect(root).toHaveAttribute("data-chapter", "12", { timeout: 20000 });
  await expect(root).toHaveAttribute("data-moving", "false");
  const explored = await root.getAttribute("data-explored");
  expect(Number(explored)).toBeGreaterThan(100);
  await page.screenshot({ path: "/tmp/lte-world-fog.png" });
  await page.locator("[data-journey-fog]").uncheck();
  await expect(page.locator(".journey-fog")).toBeHidden();
  expect(await root.getAttribute("data-explored")).toBe(explored);
  await expect(page.locator('[data-journey-pin="13"]')).toBeVisible();
  await page.screenshot({ path: "/tmp/lte-world-full.png" });
  await page.locator('[data-journey-zoom="1"]').click();
  await page.locator('[data-journey-zoom="1"]').click();
  expect(Number(await root.getAttribute("data-zoom"))).toBeGreaterThan(1.5);
  await page.locator("[data-journey-fit]").click();
  await expect(root).toHaveAttribute("data-zoom", "1.00");
  await page.locator("[data-journey-reset]").click();
  await page.locator("[data-journey-fog]").check();
  await expect(root).toHaveAttribute("data-chapter", "prologue");
  await expect(page.locator('[data-journey-pin="13"]')).toBeHidden();
  await expect(root).toHaveAttribute("data-explored", "1");
  await page.locator("[data-journey-back]").click();
  await expect(page.locator(".title-screen")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("lte-save"))).toBe(
    saved,
  );
  expect(errors).toEqual([]);
});

test("deux équipes : elles restent ensemble hors séparation et partagent la découverte", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="world-journey-trial"]').click();
  const root = page.locator(".journey-preview");
  await expect(page.locator('[data-party="wolf"] img')).toBeVisible();
  await expect(page.locator('[data-party="bear"] img')).toBeVisible();
  await page.locator("[data-journey-speed]").selectOption("8");
  await page.locator('.journey-chapters [data-journey-to="4"]').click();
  await expect(root).toHaveAttribute("data-chapter", "4");
  await expect(root).toHaveAttribute("data-separated", "true");
  const wolf = await page.locator('[data-party="wolf"]').getAttribute("data-x"),
    bear = await page.locator('[data-party="bear"]').getAttribute("data-x");
  expect(wolf).not.toBe(bear);
  await page.locator('.journey-chapters [data-journey-to="6"]').click();
  await expect(root).toHaveAttribute("data-chapter", "6");
  await expect(root).toHaveAttribute("data-separated", "true");
  await page.locator('.journey-chapters [data-journey-to="7"]').click();
  await expect(root).toHaveAttribute("data-chapter", "7");
  await expect(root).toHaveAttribute("data-separated", "false");
  const coordinates = await page
    .locator(".journey-banner")
    .evaluateAll((nodes) =>
      nodes.map((n) => [n.getAttribute("data-x"), n.getAttribute("data-y")]),
    );
  expect(coordinates[0]).toEqual(coordinates[1]);
});
