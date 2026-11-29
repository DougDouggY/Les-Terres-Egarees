import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addLocatorHandler(
    page.locator("body:not(:has(.modal-back)) .test-hub:not([open])"),
    async (hub) => {
      await hub.locator("summary").first().click();
    },
  );
});

for (const mobile of [false, true])
  test(`terrains suivants : ${mobile ? "mobile" : "ordinateur"}`, async ({
    page,
  }) => {
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    );
    await page.routeWebSocket(/.*/, () => {});
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("lte-save", "intacte"));
    await page
      .getByRole("button", { name: "Cartes suivantes · essais", exact: true })
      .click();
    const board = page.locator('canvas[aria-label="Terrain d’essai"]');
    await expect(board).toHaveAttribute("data-ready", "true");
    await expect(board).toHaveAttribute("data-map", "castle-approach");
    await expect(board).toHaveAttribute("data-scale", "close");
    await expect(board).toHaveAttribute("data-width", "42");
    await expect(board).toHaveAttribute("data-height", "48");
    await expect(page.getByLabel("Nuit", { exact: true })).toBeChecked();
    await page.screenshot({
      path: `/tmp/future-castle-${mobile ? "mobile" : "desktop"}.png`,
    });
    await page.getByLabel("Terrain", { exact: true }).selectOption("1");
    await expect(board).toHaveAttribute("data-map", "supplies");
    await expect(board).toHaveAttribute("data-scale", "regional");
    await expect(board).toHaveAttribute("data-villages", "7");
    if (!mobile) {
      const same = await page.evaluate(async () => {
        const original = await import(String("/src/landscape.ts"));
        const draft = await import(
          String("/src/rendering/prologue-draft-woods.ts")
        );
        const M = await import(String("/src/game/active-map.ts"));
        const atlas = new Image();
        atlas.src = "/assets/regional-tiles.png";
        await atlas.decode();
        const a = document.createElement("canvas"),
          b = document.createElement("canvas");
        a.width = b.width = M.W * 32;
        a.height = b.height = M.H * 32;
        original.paintWoods(a.getContext("2d")!, atlas);
        draft.paintPrologueDraftWoods(b.getContext("2d")!, atlas, M.map, M.W);
        return a.toDataURL() === b.toDataURL();
      });
      expect(same).toBe(true);
    }

    await expect(board).toHaveAttribute("data-variant", "current");
    await page.getByLabel("Version précédente", { exact: true }).check();
    await expect(board).toHaveAttribute("data-variant", "previous");
    await page.screenshot({
      path: `/tmp/future-supplies-previous-${mobile ? "mobile" : "desktop"}.png`,
    });
    await page.getByLabel("Version précédente", { exact: true }).uncheck();
    await expect(board).toHaveAttribute("data-variant", "current");
    await expect(page.getByLabel("Nuit", { exact: true })).not.toBeChecked();
    await expect(
      page.getByRole("link", { name: "Charrette PNG", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `/tmp/future-supplies-day-${mobile ? "mobile" : "desktop"}.png`,
    });
    const selectEntrance = async (x: number, y: number) => {
      await page
        .getByRole("button", { name: "Vue entière", exact: true })
        .click();
      const pos = await board.evaluate(
        (el, { x, y }) => {
          const b = el.getBoundingClientRect(),
            z = Number(el.dataset.zoom);
          return {
            x: b.x + b.width / 2 + (x + 0.5 - 48 / 2) * 32 * z,
            y: b.y + b.height / 2 + (y + 0.5 - 38 / 2) * 32 * z,
          };
        },
        { x, y },
      );
      await page.mouse.click(pos.x, pos.y);
    };
    await selectEntrance(11, 18);
    await page
      .getByRole("button", { name: "Visiter (aperçu)", exact: true })
      .click();
    await expect(board).toHaveAttribute("data-visited", "1");
    await expect(page.locator("[data-status]")).toContainText("porte refermée");
    await selectEntrance(7, 7);
    await page
      .getByRole("button", { name: "Piller (aperçu)", exact: true })
      .click();
    await expect(board).toHaveAttribute("data-pillaged", "1");
    await page.getByLabel("Village incendié (aperçu)", { exact: true }).check();
    await page.screenshot({
      path: `/tmp/supply-burned-${mobile ? "mobile" : "desktop"}.png`,
    });
    await page
      .getByLabel("Village incendié (aperçu)", { exact: true })
      .uncheck();
    await page.getByLabel("Nuit", { exact: true }).check();
    await page.getByLabel("Grille", { exact: true }).check();
    const z = Number(await board.getAttribute("data-zoom"));
    await page.getByRole("button", { name: "Zoomer", exact: true }).click();
    expect(Number(await board.getAttribute("data-zoom"))).toBeGreaterThan(z);
    await page
      .getByRole("button", { name: "Vue entière", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "Exporter la carte" }),
    ).toHaveAttribute("download", "supplies-nuit.png");
    const assets = await page.evaluate(async () =>
      Promise.all(
        ["camp", "castle", "wilds"].map(async (key) => {
          const i = new Image();
          i.src = `/assets/future-terrain/${key}.png`;
          await i.decode();
          return [i.width, i.height];
        }),
      ),
    );
    expect(assets).toEqual([
      [1024, 1024],
      [1024, 1024],
      [1024, 1024],
    ]);
    await page.screenshot({
      path: `/tmp/future-supplies-${mobile ? "mobile" : "desktop"}.png`,
    });
    if (!mobile) {
      await page
        .getByRole("button", { name: "Explorer le château validé" })
        .click();
      await expect(page.locator("#study-canvas")).toBeVisible();
      await expect(page.locator("#study-canvas")).toHaveAttribute(
        "data-ready",
        "true",
      );
      await page
        .getByRole("button", { name: "Clé — Porte principale", exact: true })
        .click();
      await expect(page.locator(".study-status")).toContainText(
        "Porte principale ouverte",
      );
      await page
        .getByRole("button", { name: "Tout révéler (aperçu)", exact: true })
        .click();
      for (const row of await page.locator(".study-door-row").all())
        await expect(row).toContainText("ouverte");
      await page.screenshot({ path: "/tmp/ch4-original-castle-open.png" });
      await page
        .getByRole("button", { name: "Réinitialiser", exact: true })
        .click();
      await expect(page.locator(".study-door-row").first()).toContainText(
        "fermée",
      );

      await page
        .getByRole("button", { name: "Retour aux tests", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "Les prochaines cartes" }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "Retour", exact: true }).click();
    expect(await page.evaluate(() => localStorage.getItem("lte-save"))).toBe(
      "intacte",
    );
    expect(errors).toEqual([]);
  });
