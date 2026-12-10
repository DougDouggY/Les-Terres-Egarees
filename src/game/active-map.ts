import { castlePlan } from "../data/plan-maps";
import { militaryCamp } from "../data/kingdom-camp-military";
import { kingdomCampMap, CAMP_W, CAMP_H } from "../data/kingdom-camp-map";
import { compactForestMap } from "../data/compact-forest-map";
import * as prologue from "./map";
import { forestMap } from "../data/forest-map";
export * from "./map";
// The authored prologue module and its protected resources remain byte-for-byte intact.
// Keep array identity for legacy imports, save coordinates and tactical consumers.
const template = structuredClone(prologue.map);
const routes = structuredClone(prologue.roadRoutes);
export let roadRoutes = prologue.roadRoutes;
export type MapId =
  | "prologue"
  | "forest"
  | "forest-compact"
  | "kingdom-camp"
  | "camp-battle"
  | "castle";
export let W = prologue.W,
  H = prologue.H;
export const key = (x: number, y: number) => y * W + x;
export const cell = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < W && y < H ? prologue.map[key(x, y)] : undefined;
export const isForestMap = (id: MapId | undefined) =>
  id === "forest" || id === "forest-compact";
export let currentMapId: MapId = "prologue";
function prepareWreckAccess() {
  for (const f of prologue.arrivalFootprints) {
    const c = prologue.map[f.y * W + f.x];
    if (c?.terrain === "arrival")
      Object.assign(c, { walk: true, cost: 1, opaque: false });
  }
}
prepareWreckAccess();
export function activateMap(id: MapId = "prologue") {
  if (id === currentMapId) {
    if (id === "prologue") prepareWreckAccess();
    return;
  }
  const board =
    id === "castle"
      ? { cells: structuredClone(castlePlan.cells), routes: [] }
      : id === "camp-battle"
        ? { cells: militaryCamp().cells, routes: [] }
        : id === "kingdom-camp"
          ? kingdomCampMap()
          : id === "forest-compact"
            ? compactForestMap()
            : id === "forest"
              ? forestMap(prologue.W, prologue.H)
              : {
                  cells: structuredClone(template),
                  routes: structuredClone(routes),
                };
  W =
    id === "castle"
      ? castlePlan.width
      : id === "camp-battle"
        ? 20
        : id === "kingdom-camp"
          ? CAMP_W
          : id === "forest-compact"
            ? 34
            : prologue.W;
  H =
    id === "castle"
      ? castlePlan.height
      : id === "camp-battle"
        ? 24
        : id === "kingdom-camp"
          ? CAMP_H
          : id === "forest-compact"
            ? 20
            : prologue.H;
  prologue.map.splice(0, prologue.map.length, ...board.cells);
  roadRoutes = board.routes;
  currentMapId = id;
  if (id === "prologue") prepareWreckAccess();
}
