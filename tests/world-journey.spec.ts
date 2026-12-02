import {unlockEditor} from "./editor-navigation";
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
  await unlockEditor(page);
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
  await expect(root).toHaveAttribute("data-explored", "4");
  await page.locator("[data-journey-back]").click();
  await expect(page.locator(".editor-screen")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("lte-save"))).toBe(
    saved,
  );
  expect(errors).toEqual([]);
});

test("deux équipes : elles restent ensemble hors séparation et partagent la découverte", async ({
  page,
}) => {
  await page.goto("/");
  await unlockEditor(page);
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

test("vue plein écran, panneaux, lumières et deux fins possibles au chapitre 6", async ({
  page,
}) => {
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="world-journey-trial"]').click();
  const root = page.locator(".journey-preview");
  await expect(root).toBeVisible();
  const labels = await page.locator(".journey-node").allTextContents();
  expect(labels.every((label) => !/^\d/.test(label))).toBe(true);
  await page.locator("[data-journey-fog]").uncheck();
  await page.locator("[data-journey-light]").selectOption("0");
  await expect(root).toHaveAttribute("data-light", "Nuit");
  await page.locator("[data-journey-full]").click();
  await expect(root).toHaveClass(/is-immersive/);
  const size = await page.locator(".journey-scroll").boundingBox();
  expect(size?.width).toBe(page.viewportSize()!.width);
  expect(size?.height).toBe(page.viewportSize()!.height);
  await page.screenshot({ path: "/tmp/lte-journey2-night-fullscreen.png" });
  await page.locator("[data-journey-exit-full]").click();
  await page.locator("[data-journey-light]").selectOption("19");
  await expect(root).toHaveAttribute("data-light", "Coucher du jour");
  await page.screenshot({ path: "/tmp/lte-journey2-dusk.png" });
  await page.locator("[data-journey-light]").selectOption("6");
  await expect(root).toHaveAttribute("data-light", "Lever du jour");
  await page.locator("[data-journey-light]").selectOption("auto");
  await page.locator("[data-journey-speed]").selectOption("8");
  for (const first of ["castle", "ambush"]) {
    await page.locator('.journey-chapters [data-journey-to="6"]').click();
    const winner = page.locator(`[data-journey-winner="${first}"]`);
    await expect(winner).toBeVisible();
    await winner.click();
    const finish = page.locator("[data-journey-finish-six]");
    await expect(finish).toBeVisible();
    const positions = await page
      .locator(".journey-banner")
      .evaluateAll((nodes) =>
        nodes.map((n) => [n.getAttribute("data-x"), n.getAttribute("data-y")]),
      );
    expect(positions[0]).toEqual(positions[1]);
    expect(Number(positions[0][0])).toBeCloseTo(
      first === "castle" ? 0.21 : 0.14,
    );
    await finish.click();
    await expect(root).toHaveAttribute("data-moving", "false");
    await expect(page.locator('[data-party="wolf"]')).toHaveAttribute(
      "data-x",
      "0.14000",
    );
    await expect(page.locator('[data-party="bear"]')).toHaveAttribute(
      "data-x",
      "0.14000",
    );
    await expect(finish).toBeHidden();
    await page.locator("[data-journey-reset]").click();
  }
});

test("plage nocturne, noms évolutifs, bouton discret et garnison alliée persistante", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "lte-team-colors-v1",
      JSON.stringify({ player1: "green", player2: "yellow", enemies: "pink" }),
    ),
  );
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="world-journey-trial"]').click();
  const root = page.locator(".journey-preview");
  await expect(root).toHaveAttribute("data-light", "Nuit");
  const opacity = await page
    .locator(".journey-fog")
    .evaluate(
      (c: HTMLCanvasElement) =>
        c
          .getContext("2d")!
          .getImageData(
            Math.round(c.width * 0.1),
            Math.round(c.height * 0.93),
            1,
            1,
          ).data[3],
    );
  expect(opacity).toBeLessThan(80);
  await page.screenshot({ path: "/tmp/lte-journey3-landing.png" });
  await expect(page.locator(".journey-garrison")).toBeHidden();
  await page.locator("[data-journey-labels]").click();
  await expect(page.locator('[data-journey-pin="0"]')).toBeHidden();
  await expect(page.locator('[data-party="wolf"]')).toBeVisible();
  await page.locator("[data-journey-labels]").click();
  await page.locator("[data-journey-speed]").selectOption("8");
  await page.locator('.journey-chapters [data-journey-to="3"]').click();
  await expect(root).toHaveAttribute("data-chapter", "3");
  await expect(root).toHaveAttribute("data-light", "Jour");
  await expect(page.locator('[data-journey-pin="3"]')).toHaveText(
    "Château abandonné",
  );
  await page.locator('.journey-chapters [data-journey-to="4"]').click();
  await expect(root).toHaveAttribute("data-chapter", "4");
  await expect(root).toHaveAttribute("data-light", "Jour");
  await expect(page.locator('[data-journey-pin="3"]')).toHaveText(
    "Château de l’Alliance",
  );
  await page.locator('.journey-chapters [data-journey-to="6"]').click();
  await expect(root).toHaveAttribute("data-chapter", "6");
  await expect(root).toHaveAttribute("data-light", "Coucher du jour");
  await page.locator('.journey-chapters [data-journey-to="7"]').click();
  await expect(root).toHaveAttribute("data-chapter", "7");
  await expect(page.locator('[data-journey-pin="3"]')).toHaveText(
    "Château abandonné",
  );
  await expect(page.locator('[data-journey-pin="7"]')).toHaveText(
    "Fort de Rochegarde",
  );
  await page.locator('.journey-chapters [data-journey-to="8"]').click();
  await expect(root).toHaveAttribute("data-chapter", "8");
  await expect(page.locator('[data-journey-pin="7"]')).toHaveText(
    "Forteresse de l’Alliance",
  );
  const flag = page.locator(".journey-garrison");
  await expect(flag).toBeVisible();
  expect(
    await flag.evaluate((el) =>
      (el as HTMLElement).style.getPropertyValue("--garrison-color"),
    ),
  ).toBe("rgb(155,92,203)");
  await page.locator("[data-journey-labels]").click();
  await expect(flag).toBeVisible();
  await expect(page.locator('[data-journey-pin="7"]')).toBeHidden();
  await page.screenshot({ path: "/tmp/lte-journey3-garrison.png" });
  await page.locator("[data-journey-all]").click();
  await expect(root).toHaveAttribute("data-chapter", "12");
  await expect(flag).toBeVisible();
  await page.locator("[data-journey-reset]").click();
  await expect(flag).toBeHidden();
  await expect(root).toHaveAttribute("data-light", "Nuit");
});
