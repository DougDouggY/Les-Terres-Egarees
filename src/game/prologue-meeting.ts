import type { Campaign, Unit } from "./types";
import { map, W, H, key, distance, village } from "./active-map";
import { los, visibility } from "./vision";
import { campVision } from "./camp-battle";
import { gridPath } from "./grid-path";
import { makeClassUnit } from "./units";
export type MeetingState = {
  northId: string;
  knightId: string;
  monster: Unit;
  enemyRoute: number[];
  heroRoute: number[];
  resolved?: boolean;
  guards?: { id: string; route: number[] }[];
};
export function visibleMeetingPair(s: Campaign) {
  const northOwner = s.factions.indexOf("north") + 1;
  const north = s.units.filter(
    (u) => u.owner === northOwner && u.hp > 0 && !u.summonedBy,
  );
  const knights = s.units.filter(
    (u) => u.owner !== 0 && u.owner !== northOwner && u.hp > 0 && !u.summonedBy,
  );
  return north
    .flatMap((n) => knights.map((k) => ({ north: n, knight: k })))
    .filter(
      ({ north: n, knight: k }) =>
        los(n, k) &&
        (distance(n, k) <= campVision(n) || distance(n, k) <= campVision(k)),
    )
    .sort(
      (a, b) =>
        distance(a.north, a.knight) - distance(b.north, b.knight) ||
        a.north.id.localeCompare(b.north.id) ||
        a.knight.id.localeCompare(b.knight.id),
    )[0];
}
export function cinematicRoute(
  s: Campaign,
  from: { x: number; y: number },
  to: { x: number; y: number },
  ignored: string[] = [],
  scriptedPassage = false,
) {
  const occupied = new Set(
    s.units
      .filter((u) => u.hp > 0 && !ignored.includes(u.id))
      .map((u) => key(u.x, u.y)),
  );
  const start = key(from.x, from.y),
    end = key(to.x, to.y);
  return gridPath(W, H, start, end, (k) =>
    (map[k]?.walk ||
      (scriptedPassage &&
        map[k] &&
        map[k].x >= village.x &&
        map[k].x < village.x + village.w &&
        map[k].y >= village.y &&
        map[k].y < village.y + village.h)) &&
    (scriptedPassage || !occupied.has(k) || k === start || k === end)
      ? Math.min(map[k].cost, 2)
      : null,
  )?.steps;
}
export function createMeeting(
  s: Campaign,
  pair: NonNullable<ReturnType<typeof visibleMeetingPair>>,
): MeetingState {
  const { north, knight } = pair;
  const adjacent = map.filter(
    (c) =>
      c.walk &&
      distance(c, knight) === 1 &&
      !s.units.some((u) => u.hp > 0 && u.x === c.x && u.y === c.y),
  );
  const approach = adjacent
    .map((c) => ({ c, route: cinematicRoute(s, village.entry, c, [], true) }))
    .filter((p) => p.route)
    .sort((a, b) => a.route!.length - b.route!.length)[0];
  const monster = makeClassUnit(
    "chapter-ambush",
    0,
    1,
    "skeleton",
    "Sans-Repos",
    village.entry.x,
    village.entry.y,
  );
  const destination = approach?.c ?? village.entry;
  const hero = map
    .filter(
      (c) =>
        c.walk &&
        distance(c, destination) === 1 &&
        !s.units.some(
          (u) => u.hp > 0 && u.id !== north.id && u.x === c.x && u.y === c.y,
        ),
    )
    .map((c) => cinematicRoute(s, north, c, [north.id], true))
    .filter((r): r is number[] => !!r)
    .sort((a, b) => a.length - b.length)[0] ?? [key(north.x, north.y)];
  return {
    northId: north.id,
    knightId: knight.id,
    monster,
    enemyRoute: approach?.route ?? [key(village.entry.x, village.entry.y)],
    heroRoute: hero,
  };
}
export function finishMeetingRescue(s: Campaign) {
  const m = s.chapter1?.meeting;
  if (!m || m.resolved) return;
  const rescuer = s.units.find((u) => u.id === m.northId && u.hp > 0),
    end = map[m.heroRoute.at(-1)!];
  if (rescuer && end) {
    rescuer.x = end.x;
    rescuer.y = end.y;
  }
  m.monster.hp = 0;
  m.resolved = true;
  visibility(s);
}
export const MEETING_STEP_MS = 240;
export function rescueDuration(m: MeetingState) {
  return (
    (m.enemyRoute.length + m.heroRoute.length - 2) * MEETING_STEP_MS + 2200
  );
}
export function waveDuration(m: MeetingState) {
  return (
    Math.max(
      0,
      ...(m.guards ?? []).map(
        (g, i) => i * 650 + g.route.length * MEETING_STEP_MS,
      ),
    ) + 1200
  );
}
export function routePose(route: number[], elapsed: number) {
  const t = Math.max(0, elapsed) / MEETING_STEP_MS,
    i = Math.min(route.length - 1, Math.floor(t));
  const a = map[route[i]],
    b = map[route[Math.min(i + 1, route.length - 1)]];
  const p = Math.min(1, (t - Math.floor(t)) / 0.78);
  return {
    x: a.x + (b.x - a.x) * p,
    y: a.y + (b.y - a.y) * p,
    moving: elapsed >= 0 && t < route.length - 1,
  };
}
