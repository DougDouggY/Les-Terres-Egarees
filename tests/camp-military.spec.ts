import { createHash } from "node:crypto";
import { test, expect } from "@playwright/test";
import { unlockEditor } from "./editor-navigation";
for (const mobile of [false, true])
  test(`camp II militaire : comparaison, visites et caméra ${mobile ? "mobile" : "ordinateur"}`, async ({
    page,
  }) => {
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    );
    await page.routeWebSocket(/.*/, () => {});
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.setItem("lte-save", "camp-conservé"),
    );
    await page
      .getByRole("button", { name: "Carte du chapitre 2", exact: true })
      .click();
    const military = page.locator("[data-camp-canvas]");
    await expect(military).toHaveAttribute("data-ready", "true");
    await expect(military).toHaveAttribute("data-map-width", "20");
    await expect(military).toHaveAttribute("data-map-height", "24");
    await expect(military).toHaveAttribute("data-building-count", "6");
    await page.getByLabel("Grille", { exact: true }).uncheck();
    await page.screenshot({
      path: `/tmp/camp-military-${mobile ? "mobile" : "desktop"}.png`,
    });
    const clickCell = async (x: number, y: number) => {
      const r = await military.boundingBox();
      const z = Number(await military.getAttribute("data-zoom")),
        cx = Number(await military.getAttribute("data-camera-x")),
        cy = Number(await military.getAttribute("data-camera-y"));
      await military.click({
        position: {
          x: r!.width / 2 + ((x + 0.5) * 32 - cx) * z,
          y: r!.height / 2 + ((y + 0.5) * 32 - cy) * z,
        },
      });
    };
    await clickCell(4, 5);
    await expect(military).toHaveAttribute("data-reachable", "true");
    await page
      .getByRole("button", { name: "Visiter · aperçu", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toContainText("Grande caserne");
    await expect(page.getByRole("dialog")).toContainText("désormais incendié");
    await expect(military).toHaveAttribute("data-visited-buildings", "1");
    await expect(page.locator("[data-camp-status]")).toContainText(
      "Bâtiment incendié",
    );
    await expect(page.getByRole("dialog")).toContainText(
      "sans entrer dans le bâtiment",
    );
    await page
      .getByRole("button", { name: "Retour à la carte", exact: true })
      .click();
    await expect(military).toHaveAttribute("data-open-houses", "0");
    await expect(
      page.getByRole("button", { name: "Bâtiment visité", exact: true }),
    ).toBeDisabled();
    await page.screenshot({
      path: `/tmp/camp-burned-${mobile ? "mobile" : "desktop"}.png`,
    });
    await expect(
      page.getByRole("button", { name: "Ouvrir la porte", exact: true }),
    ).toHaveCount(0);
    const before = Number(await military.getAttribute("data-zoom"));
    await page.getByRole("button", { name: "Zoomer", exact: true }).click();
    expect(Number(await military.getAttribute("data-zoom"))).toBeGreaterThan(
      before,
    );
    if (mobile) {
      const r = (await military.boundingBox())!,
        mid = { x: r.x + r.width / 2, y: r.y + r.height / 2 },
        cdp = await page.context().newCDPSession(page);
      const z = Number(await military.getAttribute("data-zoom"));
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: mid.x - 25, y: mid.y, id: 1 },
          { x: mid.x + 25, y: mid.y, id: 2 },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: mid.x - 65, y: mid.y, id: 1 },
          { x: mid.x + 65, y: mid.y, id: 2 },
        ],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      expect(Number(await military.getAttribute("data-zoom"))).toBeGreaterThan(
        z,
      );
      expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
      await cdp.detach();
    }
    await page
      .getByRole("button", { name: "Voir les bâtiments", exact: true })
      .click();
    await expect(military).toHaveAttribute("data-zoom", "2");
    await page.screenshot({
      path: `/tmp/camp-military-detail-${mobile ? "mobile" : "desktop"}.png`,
    });
    await page.getByRole("button", { name: "Retour", exact: true }).click();
    expect(await page.evaluate(() => localStorage.getItem("lte-save"))).toBe(
      "camp-conservé",
    );
    expect(errors).toEqual([]);
  });

test("murets : raccords continus et ouvertures conservées", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const D = await import(String("/src/data/kingdom-camp-military.ts")),
      R = await import(String("/src/rendering/camp-low-walls.ts"));
    const s = D.militaryCamp(),
      stone = new Image(),
      art = new Image();
    stone.src = "/assets/chapter-5-6/fortress-materials.png";
    art.src = "/assets/kingdom-camp/buildings-layered.png";
    await Promise.all([stone.decode(), art.decode()]);
    const walls = R.campLowWalls(s, stone, art),
      ctx = walls.getContext("2d")!;
    const alpha = (x: number, y: number) =>
      ctx.getImageData(x, y, 1, 1).data[3];
    let broken = 0,
      unfilled = 0;
    for (const wall of s.walls) {
      const data = ctx.getImageData(wall.x * 64, wall.y * 64, 64, 64).data;
      for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) unfilled++;
    }
    for (const w of s.walls) {
      if (
        s.walls.some(
          (n: any) =>
            n.material === w.material && n.x === w.x + 1 && n.y === w.y,
        ) &&
        alpha((w.x + 1) * 64, w.y * 64 + 32) < 250
      )
        broken++;
      if (
        s.walls.some(
          (n: any) =>
            n.material === w.material && n.x === w.x && n.y === w.y + 1,
        ) &&
        alpha(w.x * 64 + 32, (w.y + 1) * 64) < 250
      )
        broken++;
    }
    return {
      broken,
      unfilled,
      gaps: [
        [4, 6],
        [14, 6],
        [7, 14],
        [18, 12],
      ].map(([x, y]) => alpha(x * 64 + 32, y * 64 + 32)),
      size: [walls.width, walls.height],
    };
  });
  expect(result.broken).toBe(0);
  expect(result.unfilled).toBe(0);
  expect(result.gaps).toEqual([0, 0, 0, 0]);
  expect(result.size).toEqual([1280, 1536]);
});

test("six visites : chaque maison devient incendiée une seule fois", async ({
  page,
}) => {
  await page.routeWebSocket(/.*/, () => {});
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Carte du chapitre 2", exact: true })
    .click();

  const canvas = page.locator("[data-camp-canvas]");
  await expect(canvas).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Grille", { exact: true }).uncheck();
  const buildings = await page.evaluate(async () => {
    const D = await import(String("/src/data/kingdom-camp-military.ts"));
    return D.militaryCamp().buildings.map((b: any) => ({
      x: b.entry.x,
      y: b.entry.y + 1,
    }));
  });
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i],
      r = (await canvas.boundingBox())!,
      z = Number(await canvas.getAttribute("data-zoom")),
      cx = Number(await canvas.getAttribute("data-camera-x")),
      cy = Number(await canvas.getAttribute("data-camera-y"));
    await canvas.click({
      position: {
        x: r.width / 2 + ((b.x + 0.5) * 32 - cx) * z,
        y: r.height / 2 + ((b.y + 0.5) * 32 - cy) * z,
      },
    });
    await page
      .getByRole("button", { name: "Visiter · aperçu", exact: true })
      .click();
    await expect(canvas).toHaveAttribute(
      "data-visited-buildings",
      String(i + 1),
    );
    await page
      .getByRole("button", { name: "Retour à la carte", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Bâtiment visité", exact: true }),
    ).toBeDisabled();
  }
  await expect(canvas).toHaveAttribute("data-open-houses", "0");
  await page.screenshot({ path: "/tmp/camp-all-burned.png" });
});

test("végétation transparente : le chemin reste visible sous arbres et buissons", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const D = await import(String("/src/data/kingdom-camp-military.ts"));
    const R = await import(String("/src/ui/kingdom-camp-military-renderer.ts"));
    const paths = [
      "regional-tiles.png",
      "kingdom-camp/buildings-layered.png",
      "kingdom-camp/military-life.png",
      "chapter-5-6/fortress-materials.png",
      "kingdom-camp/compact-buildings.png",
      "kingdom-camp/compact-buildings-burned.png",
    ];
    const images = await Promise.all(
      paths.map(async (path) => {
        const image = new Image();
        image.src = "/assets/" + path;
        await image.decode();
        return image;
      }),
    );
    const render = (scene: any) =>
      new R.MilitaryCampRenderer(scene, ...images).layer();
    const scene = D.militaryCamp();
    const actual = render(scene).getContext("2d")!;
    const clean = render({ ...scene, props: [] }).getContext("2d")!;
    const wrong = render({
      ...scene,
      props: [],
      groundCells: scene.cells,
    }).getContext("2d")!;
    const targets = scene.props.filter(
      (p: any) => scene.groundCells[p.y * scene.width + p.x].terrain === "road",
    );
    let visibleRoad = 0;
    const cornersMatch = targets.map((p: any) => {
      const x = p.x * 64 + 2,
        y = p.y * 64 + 2;
      const a = Array.from(actual.getImageData(x, y, 1, 1).data);
      const b = Array.from(clean.getImageData(x, y, 1, 1).data);
      const grass = Array.from(wrong.getImageData(x, y, 1, 1).data);
      if (b.some((value, i) => value !== grass[i])) visibleRoad++;
      return a.every((value, i) => value === b[i]);
    });
    const atlas = document.createElement("canvas");
    atlas.width = images[2].width;
    atlas.height = images[2].height;
    const ctx = atlas.getContext("2d")!;
    ctx.drawImage(images[2], 0, 0);
    return {
      count: targets.length,
      cornersMatch,
      visibleRoad,
      transparentCorners: [0, 1, 2].map(
        (i) => ctx.getImageData(i * 256, 0, 1, 1).data[3],
      ),
    };
  });
  expect(result.count).toBeGreaterThan(0);
  expect(result.cornersMatch.every(Boolean)).toBe(true);
  expect(result.visibleRoad).toBeGreaterThan(0);
  expect(result.transparentCorners).toEqual([0, 0, 0]);
});

test("murets : grande façade et dix exceptions de dessus conservées", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const D = await import(String("/src/data/kingdom-camp-military.ts"));
    const R = await import(String("/src/rendering/camp-low-walls.ts"));
    const atlas = document.createElement("canvas");
    atlas.width = 1024;
    atlas.height = 1024;
    const c = atlas.getContext("2d")!;
    c.fillStyle = "#00ff00";
    c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = "#ff0000";
    c.fillRect(0, 88, 256, 168);
    const s = D.militaryCamp(),
      layer = R.campLowWalls(s, atlas, atlas).getContext("2d")!;
    return {
      exceptions: Array.from(R.campWallTopCells),
      faces: s.walls.map((p: any) => ({
        number: p.y * s.width + p.x + 1,
        red: layer.getImageData(p.x * 64 + 32, p.y * 64 + 30, 1, 1).data[0],
      })),
    };
  });
  const exceptions = [53, 58, 33, 38, 219, 199, 299, 283, 303, 323];
  expect(result.exceptions).toEqual(exceptions);
  for (const face of result.faces)
    expect(face.red, `case ${face.number}`).toBe(
      exceptions.includes(face.number) ? 0 : 255,
    );
});

test("portraits du Royaume : visière opaque et nouveaux officiers sur fond transparent", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const M = await import(String("/src/ui/portrait-mask.ts"));
    const read = async (id: string) => {
      const im = new Image();
      im.src = `/assets/portraits/${id}.png`;
      await im.decode();
      const canvas = document.createElement("canvas");
      canvas.width = im.width;
      canvas.height = im.height;
      const c = canvas.getContext("2d")!;
      c.drawImage(im, 0, 0);
      return {
        width: im.width,
        height: im.height,
        pixels: c.getImageData(0, 0, im.width, im.height).data,
      };
    };
    const soldiers = [];
    for (const id of ["N01", "N03"]) {
      const a = await read(id),
        mask = M.portraitBackdropMask(a.pixels, a.width, a.height, 0.47, 0, id);
      let protectedDark = 0;
      for (let y = Math.floor(a.height * 0.28); y < a.height * 0.43; y++)
        for (let x = Math.floor(a.width * 0.31); x < a.width * 0.59; x++) {
          const k = (y * a.width + x) * 4,
            r = a.pixels[k],
            g = a.pixels[k + 1],
            b = a.pixels[k + 2];
          if (
            r < 18 &&
            g < 26 &&
            b < 48 &&
            g >= r + 3 &&
            b >= g + 4 &&
            mask[k + 3] === 255
          )
            protectedDark++;
        }
      soldiers.push({ protectedDark, outside: mask[3] });
    }
    const officers = [];
    for (const id of ["B01", "B02"]) {
      const a = await read(id);
      officers.push({
        id,
        width: a.width,
        height: a.height,
        outside: a.pixels[3],
        body: a.pixels[
          (Math.floor(a.height * 0.9) * a.width + Math.floor(a.width * 0.5)) *
            4 +
            3
        ],
      });
    }
    return { soldiers, officers };
  });
  for (const s of result.soldiers) {
    expect(s.protectedDark).toBeGreaterThan(0);
    expect(s.outside).toBe(0);
  }
  for (const o of result.officers) {
    expect(o.width).toBe(416);
    expect(o.outside).toBe(0);
    expect(o.body).toBeGreaterThanOrEqual(250);
  }
});

test("Comparatif Autotiling : même carte, même vue et pinceau isolé", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 1000 });
  await page.goto("/");
  await page.addStyleTag({ content: ".camp-scroll { height: 760px }" });
  await page.evaluate(() => localStorage.setItem("lte-save", "camp-conservé"));
  await unlockEditor(page);
  const open = async (action: string) => {
    await page.locator(".test-hub > summary").click();
    await page.locator(`[data-action="${action}"]`).click();
    await expect(canvas).toHaveAttribute("data-ready", "true");
  };
  const canvas = page.locator("[data-camp-canvas]");
  const pixels = async () => {
    const png = await canvas.evaluate((el: HTMLCanvasElement) =>
      el.toDataURL(),
    );
    return createHash("sha256").update(png).digest("hex");
  };
  await open("kingdom-camp");
  const original = await pixels();
  await page.locator("[data-camp-back]").click();
  await open("camp-autotiling");
  expect(await pixels()).toBe(original);
  await page.getByRole("button", { name: "Zoomer", exact: true }).click();
  await canvas.press("ArrowRight");
  await page.getByLabel("Grille", { exact: true }).uncheck();
  const view = () =>
    canvas.evaluate(({ dataset: d }) => [
      d.cameraX,
      d.cameraY,
      d.zoom,
      d.grid,
      d.buildingCount,
    ]);
  const before = await view();
  const classic = await pixels();
  await page.locator("[data-camp-mode]").click();
  await expect(canvas).toHaveAttribute("data-ground-mode", "autotiling");
  expect(await view()).toEqual(before);
  const auto = await pixels();
  expect(auto).not.toBe(classic);
  await canvas.press("T");
  expect(await pixels()).toBe(classic);
  await canvas.press("T");
  expect(await pixels()).toBe(auto);

  await page.getByLabel("Pinceau").selectOption("water");
  const bounds = (await canvas.boundingBox())!;
  const center = {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  };
  await page.mouse.move(center.x - 75, center.y - 75);
  await page.mouse.down();
  await page.mouse.move(center.x + 75, center.y + 75);
  await page.mouse.up();
  await expect
    .poll(async () => Number(await canvas.getAttribute("data-edited-tiles")))
    .toBeGreaterThan(1);
  expect(await pixels()).not.toBe(auto);
  await page.getByRole("button", { name: "Restaurer la carte" }).click();
  await expect(canvas).toHaveAttribute("data-edited-tiles", "0");
  expect(await pixels()).toBe(auto);
  expect(await page.evaluate(() => localStorage.getItem("lte-save"))).toBe(
    "camp-conservé",
  );
});
