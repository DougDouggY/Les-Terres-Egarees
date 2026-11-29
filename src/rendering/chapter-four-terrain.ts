import { completeFrame } from "./regional-landmarks";
import { paintPrologueDraftWoods } from "./prologue-draft-woods";
import { regionalMountainSilhouettes } from "./regional-landmarks";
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
  village: "assets/chapter-4/supply-village.png",
  villageClosed: "assets/chapter-4/supply-village-closed.png",
  villageBurned: "assets/chapter-4/supply-village-burned.png",
} as const;
export function chapterFourLayers(
  m: TerrainDraft,
  images: ReadonlyMap<string, HTMLImageElement>,
  burnedVillages: ReadonlySet<string> = new Set(),
  visitedVillages: ReadonlySet<string> = new Set(),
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
    regionalMountainSilhouettes(c, data.cells, regional, m.width, m.height);
    c.save();
    c.scale(2, 2);
    paintPrologueDraftWoods(c, regional, data.cells, m.width);
    c.restore();
    const village = completeFrame(images.get("village")!, 0, 1, 1);
    for (const v of data.villages) {
      const appearance = burnedVillages.has(v.id)
        ? completeFrame(images.get("villageBurned")!, 0, 1, 1)
        : visitedVillages.has(v.id)
          ? completeFrame(images.get("villageClosed")!, 0, 1, 1)
          : village;
      const scale = Math.min(
        (v.w * 64) / village.width,
        (v.h * 64) / village.height,
      );
      const w = village.width * scale,
        h = village.height * scale;
      c.drawImage(
        appearance,
        v.x * 64 + (v.w * 64 - w) / 2,
        (v.y + v.h) * 64 - h,
        w,
        h,
      );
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
