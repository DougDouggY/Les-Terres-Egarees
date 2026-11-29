import type { TerrainDraft } from "../data/future-terrain-maps";
import { buildPlan, createPlanState } from "../data/plan-maps";
import { loadPlanArtwork, PLAN_RENDER_TILE } from "./plan-renderer";
import {
  loadCastleExperiment,
  renderCastleExperiment,
  renderCastleExperimentRoof,
} from "./castle-experiment";
import { MilitaryCampRenderer } from "../ui/kingdom-camp-military-renderer";
let castle: HTMLCanvasElement | undefined;
let loading: Promise<void> | undefined;
/** Reuse the approved renderer, not an approximation of the castle facade. */
export function prepareChapterFourCastle() {
  return (loading ??= Promise.all([loadPlanArtwork(), loadCastleExperiment()])
    .then(([old, art]) => {
      const state = createPlanState(buildPlan("castle"));
      castle = renderCastleExperiment(state, old, art);
      castle
        .getContext("2d")!
        .drawImage(renderCastleExperimentRoof(state, old, art), 0, 0);
    })
    .catch((error) => {
      loading = undefined;
      throw error;
    }));
}
export const CHAPTER_FOUR_ASSETS = {
  localArchitecture: "assets/kingdom-camp/buildings-layered.png",
  localProps: "assets/kingdom-camp/military-life.png",
  houses: "assets/kingdom-camp/compact-buildings.png",
} as const;
export function chapterFourLayers(
  m: TerrainDraft,
  images: ReadonlyMap<string, HTMLImageElement>,
) {
  const data = m.chapterFour!;
  const create = () => {
    const c = document.createElement("canvas");
    c.width = m.width * 64;
    c.height = m.height * 64;
    return c;
  };
  let ground = create();
  const objects = create();
  if (data.outdoor)
    ground = new MilitaryCampRenderer(
      data.outdoor,
      images.get("regional")!,
      images.get("localArchitecture")!,
      images.get("localProps")!,
      images.get("fortress")!,
      images.get("houses")!,
      images.get("houses")!,
    ).layer();
  const c = ground.getContext("2d")!,
    regional = images.get("regional")!;
  const stamp = (
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    x: number,
    y: number,
    w = 64,
    h = 64,
  ) => c.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  if (data.scale === "regional") {
    for (const cell of data.cells) {
      c.save();
      c.translate(
        cell.x * 64 + (cell.x % 2 ? 64 : 0),
        cell.y * 64 + (cell.y % 2 ? 64 : 0),
      );
      c.scale(cell.x % 2 ? -1 : 1, cell.y % 2 ? -1 : 1);
      stamp(regional, 0, 0, 128, 128, 0, 0);
      c.restore();
    }
    const roads = create(),
      rc = roads.getContext("2d")!;
    for (const cell of data.cells)
      rc.drawImage(
        regional,
        256,
        0,
        128,
        128,
        cell.x * 64,
        cell.y * 64,
        64,
        64,
      );
    rc.globalCompositeOperation = "destination-in";
    rc.drawImage(campMask(data.cells, m.width, m.height, "road"), 0, 0);
    c.drawImage(roads, 0, 0);
    const water = create(),
      wc = water.getContext("2d")!;
    for (const cell of data.cells)
      wc.drawImage(
        regional,
        512,
        0,
        128,
        128,
        cell.x * 64,
        cell.y * 64,
        64,
        64,
      );
    wc.globalCompositeOperation = "destination-in";
    wc.drawImage(campMask(data.cells, m.width, m.height, "water"), 0, 0);
    c.drawImage(water, 0, 0);
    // Large continuous materials avoid a checkerboard of miniature forest tiles.
    for (const [terrain, index] of [
      ["forest", 6],
      ["rock", 7],
    ] as const) {
      const texture = document.createElement("canvas");
      texture.width = texture.height = 512;
      const tc = texture.getContext("2d")!;
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          tc.save();
          tc.translate(terrain === "forest" && x ? 512 : x * 256, y * 256);
          tc.scale(terrain === "forest" && x ? -1 : 1, 1);
          tc.drawImage(regional, index * 128, 0, 128, 128, 0, 0, 256, 256);
          tc.restore();
        }
      const patch = create(),
        pc = patch.getContext("2d")!;
      pc.fillStyle = pc.createPattern(texture, "repeat")!;
      pc.fillRect(0, 0, patch.width, patch.height);
      pc.globalCompositeOperation = "destination-in";
      pc.drawImage(campMask(data.cells, m.width, m.height, terrain), 0, 0);
      c.drawImage(patch, 0, 0);
    }
    const houses = images.get("houses")!;
    const crops = [0, 1, 4].map((index) => {
      const a = document.createElement("canvas");
      a.width = houses.width / 3;
      a.height = houses.height / 2;
      const ac = a.getContext("2d")!;
      ac.drawImage(
        houses,
        (index % 3) * a.width,
        Math.floor(index / 3) * a.height,
        a.width,
        a.height,
        0,
        0,
        a.width,
        a.height,
      );
      const rgba = ac.getImageData(0, 0, a.width, a.height).data;
      let left = a.width,
        top = a.height,
        right = 0,
        bottom = 0;
      for (let y = 0; y < a.height; y++)
        for (let x = 0; x < a.width; x++)
          if (rgba[(y * a.width + x) * 4 + 3] > 32) {
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x + 1);
            bottom = Math.max(bottom, y + 1);
          }
      return { a, left, top, w: right - left, h: bottom - top };
    });
    for (const v of data.villages) {
      // A nine-cell landmark with a lane and three intact village houses.
      c.save();
      const x = v.x * 64,
        y = v.y * 64;
      c.fillStyle = "#8a794235";
      c.beginPath();
      c.ellipse(x + 96, y + 108, 88, 76, 0, 0, Math.PI * 2);
      c.fill();
      for (const [i, dx, dy, w, h] of [
        [0, 5, 8, 102, 95],
        [1, 96, 25, 90, 91],
        [2, 39, 99, 108, 88],
      ]) {
        const a = crops[i];
        const scale = Math.min(w / a.w, h / a.h);
        c.drawImage(
          a.a,
          a.left,
          a.top,
          a.w,
          a.h,
          x + dx + (w - a.w * scale) / 2,
          y + dy + h - a.h * scale,
          a.w * scale,
          a.h * scale,
        );
      }
      c.restore();
    }
  }
  // One water crossing is a bridge, not grass painted across the river.
  const wilds = images.get("wilds")!;
  for (const cell of data.cells)
    if (cell.terrain === "stairs")
      stamp(wilds, 0, 512, 256, 256, cell.x * 64, cell.y * 64);
  if (data.castleCrop && castle)
    c.drawImage(
      castle,
      0,
      data.castleCrop.sourceY * PLAN_RENDER_TILE,
      m.width * PLAN_RENDER_TILE,
      10 * PLAN_RENDER_TILE,
      0,
      0,
      m.width * 64,
      10 * 64,
    );
  if (data.cart) {
    const p = data.cart,
      o = objects.getContext("2d")!,
      image = images.get("objects")!;
    const sw = image.width / 4,
      sh = image.height / 4;
    o.drawImage(
      image,
      2 * sw,
      0,
      sw,
      sh,
      p.x * 64,
      p.y * 64,
      p.w * 64,
      p.h * 64,
    );
  }
  return { ground, objects };
}
import { campRoadMask } from "../ui/kingdom-camp-renderer";
import type { Cell } from "../game/types";
function campMask(
  cells: Cell[],
  width: number,
  height: number,
  terrain: Cell["terrain"],
) {
  return campRoadMask(
    cells.map((c) => ({
      ...c,
      terrain: c.terrain === terrain ? "road" : "grass",
    })),
    width,
    height,
  );
}
