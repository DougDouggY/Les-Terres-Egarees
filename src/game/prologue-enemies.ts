import { cinematicRoute } from "./prologue-meeting";
import { gainLevel } from "./progression";
import type { Campaign } from "./types";
import { makeClassUnit } from "./units";
import { map, key, distance, village } from "./active-map";
import { at } from "./queries";
import { reachable, attackCells } from "./pathfinding";
export type ChapterEnemy = "sword" | "axe" | "lance" | "bow";
const profiles = {
  sword: ["skeleton", "Porte-lame déchu"],
  axe: ["sans_axe", "Squelette hacheur"],
  lance: ["sans_spear", "Squelette lancier"],
  bow: ["sans_archer", "Archer squelette"],
} as const;
export function chapterEnemy(
  id: string,
  front: 1 | 2,
  type: ChapterEnemy,
  x: number,
  y: number,
) {
  const [cls, name] = profiles[type];
  const u = makeClassUnit(id, 0, front, cls, name, x, y, "male");
  Object.assign(u, {
    hasPersonalName: false,
    factionLabel: "Sans-repos",
    kind: "skeleton" as const,
    hp: 18,
    maxHp: 18,
    strength: type === "bow" ? 4 : 5,
    defense: 1,
    agility: 3,
    initiative: 4,
    accuracy: 58,
    move: 3,
    vision: 6,
    potions: 0,
  });
  return u;
}
export const prologueDeployment: {
  id: string;
  side: 1 | 2;
  type: ChapterEnemy;
  x: number;
  y: number;
}[] = [
  { id: "e1", side: 1, type: "axe", x: 16, y: 10 },
  { id: "e2", side: 2, type: "sword", x: 48, y: 28 },
  { id: "e3", side: 1, type: "sword", x: 28, y: 20 },
  { id: "e4", side: 2, type: "lance", x: 37, y: 20 },
  { id: "e7", side: 1, type: "lance", x: 22, y: 13 },
  { id: "e8", side: 1, type: "bow", x: 22, y: 18 },
  { id: "e9", side: 2, type: "axe", x: 44, y: 25 },
  { id: "e10", side: 2, type: "bow", x: 42, y: 27 },
];
export function freeChapterCell(
  s: Pick<Campaign, "units">,
  x: number,
  y: number,
) {
  return map
    .filter(
      (c) =>
        c.walk && !s.units.some((u) => u.hp > 0 && u.x === c.x && u.y === c.y),
    )
    .sort(
      (a, b) =>
        distance(a, { x, y }) - distance(b, { x, y }) ||
        key(a.x, a.y) - key(b.x, b.y),
    )[0];
}
export function spawnSanctuaryGuards(s: Campaign) {
  const ids: string[] = [];
  const routes: { id: string; route: number[] }[] = [];
  const types: ChapterEnemy[] = ["sword", "lance", "axe", "bow", "sword"];
  for (let i = 0; i < 5; i++) {
    const id = `sanctuary-${i}`;
    if (s.units.some((u) => u.id === id)) continue;
    const c = map
      .filter(
        (c) =>
          c.walk &&
          !at(s, c.x, c.y) &&
          distance(c, village.entry) <= 5 &&
          c.y >= village.entry.y,
      )
      .map((c) => ({ c, route: cinematicRoute(s, village.entry, c, [], true) }))
      .filter((p) => p.route)
      .sort(
        (a, b) =>
          distance(b.c, village.entry) - distance(a.c, village.entry) ||
          key(a.c.x, a.c.y) - key(b.c.x, b.c.y),
      )[0];
    if (!c) continue;
    const guard = chapterEnemy(id, i % 2 ? 2 : 1, types[i], c.c.x, c.c.y);
    for (let level = 1; level < (i % 2 ? 3 : 2); level++) gainLevel(s, guard);
    guard.hp = guard.maxHp;
    // The cinematic has already brought this unit into battle.
    guard.arriving = false;
    s.units.push(guard);
    ids.push(id);
    routes.push({ id, route: c.route! });
  }
  if (s.chapter1?.meeting && routes.length) s.chapter1.meeting.guards = routes;

  return ids;
}

export { prologueDeployment as chapter1Deployment };
