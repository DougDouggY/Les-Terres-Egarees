import type { Cell } from "../game/types";
import type { PlanMap } from "../data/plan-maps";
import { campRoadMask } from "../ui/kingdom-camp-renderer";
/** Same native material size and mirrored continuity as the approved chapter-II camp. */
export function localOutdoorGround(
  cells: Cell[],
  width: number,
  height: number,
  atlas: HTMLImageElement,
) {
  const out = document.createElement("canvas");
  out.width = width * 64;
  out.height = height * 64;
  const c = out.getContext("2d")!;
  const texture = (index: number) => {
    const a = document.createElement("canvas");
    a.width = a.height = 512;
    const t = a.getContext("2d")!;
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        t.save();
        t.translate(x ? 512 : 0, y ? 512 : 0);
        t.scale(x ? -1 : 1, y ? -1 : 1);
        t.drawImage(
          atlas,
          (index % 8) * 128,
          Math.floor(index / 8) * 128,
          128,
          128,
          0,
          0,
          256,
          256,
        );
        t.restore();
      }
    return a;
  };
  c.fillStyle = c.createPattern(texture(0), "repeat")!;
  c.fillRect(0, 0, out.width, out.height);
  const paths = document.createElement("canvas");
  paths.width = out.width;
  paths.height = out.height;
  const p = paths.getContext("2d")!;
  p.fillStyle = p.createPattern(texture(2), "repeat")!;
  p.fillRect(0, 0, out.width, out.height);
  p.globalCompositeOperation = "destination-in";
  p.drawImage(campRoadMask(cells, width, height), 0, 0);
  c.drawImage(paths, 0, 0);
  return out;
}
const cache = new WeakMap<PlanMap, HTMLCanvasElement>();
export function castleOutdoorGround(map: PlanMap, atlas: HTMLImageElement) {
  let ground = cache.get(map);
  if (ground) return ground;
  const cells = map.cells.map((c, k) => ({
    ...c,
    terrain: map.tiles[k] === "path" ? ("road" as const) : ("grass" as const),
  }));
  ground = localOutdoorGround(cells, map.width, map.height, atlas);
  cache.set(map, ground);
  return ground;
}
