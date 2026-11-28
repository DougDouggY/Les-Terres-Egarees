import { test, expect } from "@playwright/test";
for (const mobile of [false, true])
  test(`aperçu unique du camp militaire ${mobile ? "mobile" : "ordinateur"}`, async ({
    page,
  }) => {
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    );
    await page.goto("/");
    await page
      .getByRole("button", { name: "Carte du chapitre 2", exact: true })
      .click();
    const canvas = page.locator("[data-camp-canvas]");
    await expect(canvas).toHaveAttribute("data-ready", "true");
    await expect(canvas).toHaveAttribute("data-building-count", "6");
    await expect(canvas).toHaveAttribute("data-scale", "camp-military-visits");
    await expect(
      page.getByLabel("Version du camp", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Ouvrir la porte", exact: true }),
    ).toHaveCount(0);
  });

test("couches réelles : quatre murs permanents, aucun plancher sous leur emprise et chemins raccordés", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Carte du chapitre 2", exact: true })
    .click();
  await expect(page.locator("[data-camp-canvas]")).toHaveAttribute(
    "data-ready",
    "true",
  );
  const results = await page.evaluate(async () => {
    const A = await import(String("/src/game/active-map.ts"));
    A.activateMap("kingdom-camp");
    const D = await import(String("/src/data/kingdom-camp-map.ts")),
      R = await import(String("/src/ui/kingdom-camp-renderer.ts")),
      T = await import(String("/src/data/village-tileset.ts"));
    const ground = new Image(),
      art = new Image(),
      construction = new Image();
    ground.src = "/assets/regional-tiles.png";
    art.src = "/" + T.villageTileset.source;
    construction.src = "/assets/future-terrain/camp.png";
    await Promise.all([ground.decode(), art.decode(), construction.decode()]);
    const renderer = new R.CampTerrainRenderer(ground, art, construction);
    const buildings = D.campBuildings.map((b: any) => {
      const a = renderer.buildingLayers(b, false),
        o = renderer.buildingLayers(b, true);
      const floor = o.floor
        .getContext("2d")!
        .getImageData(0, 0, o.floor.width, o.floor.height).data;
      const closed = a.walls
        .getContext("2d")!
        .getImageData(0, 0, a.walls.width, a.walls.height).data;
      const opened = o.walls
        .getContext("2d")!
        .getImageData(0, 0, o.walls.width, o.walls.height).data;
      let floorUnderWalls = 0,
        changedWalls = 0,
        minWallCoverage = 1;
      for (let y = 0; y < b.h; y++)
        for (let x = 0; x < b.w; x++) {
          if (
            D.isCampInterior(b, b.x + x, b.y + y) ||
            (b.x + x === b.entry.x && b.y + y === b.entry.y)
          )
            continue;
          let opaque = 0;
          for (let py = 0; py < 64; py++)
            for (let px = 0; px < 64; px++) {
              const i = ((y * 64 + py) * o.floor.width + x * 64 + px) * 4;
              if (floor[i + 3]) floorUnderWalls++;
              if (opened[i + 3] > 200) opaque++;
              for (let k = 0; k < 4; k++)
                if (closed[i + k] !== opened[i + k]) changedWalls++;
            }
          minWallCoverage = Math.min(minWallCoverage, opaque / 4096);
        }
      let gapsAtJambs = 0,
        unequalSideCaps = 0;
      const doorX = (b.entry.x - b.x) * 64;
      for (let py = (b.h - 1) * 64; py < b.h * 64; py++)
        for (const dx of [0, 1, 2, 3, 60, 61, 62, 63]) {
          const i = (py * o.walls.width + doorX + dx) * 4 + 3;
          if (opened[i] !== 255 || closed[i] !== 255) gapsAtJambs++;
        }
      // Both side columns and their north corners use matching caps; south corners are facades.
      for (let py = 0; py < (b.h - 1) * 64; py++)
        for (let px = 0; px < 64; px++)
          for (let k = 0; k < 4; k++) {
            const left = (py * o.walls.width + px) * 4 + k;
            const right = (py * o.walls.width + (b.w - 1) * 64 + px) * 4 + k;
            if (opened[left] !== opened[right]) unequalSideCaps++;
          }
      let wrongSouthCornerPixels = 0;
      for (const [sourceX, destinationX] of [
        [512, 0],
        [768, (b.w - 1) * 64],
      ]) {
        const expected = document.createElement("canvas");
        expected.width = expected.height = 64;
        expected
          .getContext("2d")!
          .drawImage(construction, sourceX, 256, 256, 256, 0, 0, 64, 64);
        const pixels = expected
          .getContext("2d")!
          .getImageData(0, 0, 64, 64).data;
        const actual = o.walls
          .getContext("2d")!
          .getImageData(destinationX, (b.h - 1) * 64, 64, 64).data;
        for (let i = 0; i < pixels.length; i++)
          if (pixels[i] !== actual[i]) wrongSouthCornerPixels++;
      }
      const roofPixels = a.roof
        .getContext("2d")!
        .getImageData(0, 0, a.roof.width, (b.h - 1) * 64).data;
      let uncoveredRoofPixels = 0;
      for (let i = 3; i < roofPixels.length; i += 4)
        if (roofPixels[i] !== 255) uncoveredRoofPixels++;
      const alpha = (c: HTMLCanvasElement) =>
        c
          .getContext("2d")!
          .getImageData(0, 0, c.width, c.height)
          .data.some((v, i) => i % 4 === 3 && v > 0);
      return {
        id: b.id,
        floorUnderWalls,
        changedWalls,
        minWallCoverage,
        wrongSouthCornerPixels,
        gapsAtJambs,
        unequalSideCaps,
        uncoveredRoofPixels,
        closedRoof: alpha(a.roof),
        openRoof: alpha(o.roof),
      };
    });
    const mask = R.campRoadMask(),
      c = mask.getContext("2d")!;
    const a = (x: number, y: number) => c.getImageData(x, y, 1, 1).data[3];
    return {
      buildings,
      road: {
        inside: a(17 * 64 + 32, 18 * 64 + 32),
        edge: a(17 * 64, 18 * 64 + 32),
        outside: a(17 * 64 - 32, 18 * 64 + 32),
      },
    };
  });
  expect(results.buildings).toHaveLength(4);
  for (const b of results.buildings) {
    expect(b.floorUnderWalls, b.id).toBe(0);
    expect(b.changedWalls, b.id).toBe(0);
    expect(b.minWallCoverage, b.id).toBeGreaterThan(0.7);
    expect(b.wrongSouthCornerPixels, b.id).toBe(0);
    expect(b.gapsAtJambs, b.id).toBe(0);
    expect(b.unequalSideCaps, b.id).toBe(0);
    expect(b.uncoveredRoofPixels, b.id).toBe(0);
    expect(b.closedRoof, b.id).toBe(true);
    expect(b.openRoof, b.id).toBe(false);
  }
  expect(results.road.inside).toBe(255);
  expect(results.road.outside).toBe(0);
  expect(results.road.edge).toBeGreaterThan(0);
  expect(results.road.edge).toBeLessThan(255);
});
