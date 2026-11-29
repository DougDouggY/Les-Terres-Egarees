import {
  regionalWholeSilhouettes,
  villagePalisade,
} from "./regional-landmarks";
import type { TerrainDraft } from "../data/future-terrain-maps";
import { chapterFourCastleState } from "../data/chapter-four-terrain";
import { loadPlanArtwork, PLAN_RENDER_TILE } from "./plan-renderer";
import {
  loadCastleExperiment,
  renderCastleExperiment,
} from "./castle-experiment";
import { MilitaryCampRenderer } from "../ui/kingdom-camp-military-renderer";
let castle: HTMLCanvasElement | undefined;
let loading: Promise<void> | undefined;
/** Reuse the approved renderer, not an approximation of the castle facade. */
export function prepareChapterFourCastle() {
  return (loading ??= Promise.all([loadPlanArtwork(), loadCastleExperiment()])
    .then(([old, art]) => {
      const state = chapterFourCastleState();
      castle = renderCastleExperiment(state, old, art);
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
    regionalWholeSilhouettes(
      c,
      data.cells,
      regional,
      images.get("localProps")!,
      m.width,
      m.height,
    );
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
        [0, 19, 38, 80, 76],
        [1, 99, 45, 74, 72],
        [2, 53, 98, 82, 72],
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
      villagePalisade(c, v.x * 64, v.y * 64, images.get("objects")!);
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
      data.castleCrop.rows * PLAN_RENDER_TILE,
      0,
      0,
      m.width * 64,
      data.castleCrop.rows * 64,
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
