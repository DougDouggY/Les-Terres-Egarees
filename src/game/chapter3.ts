import {
  castlePlan,
  createPlanState,
  objectCells,
  openPlanDoor,
  planWalkable,
} from "../data/plan-maps";
import { activateMap, key, map } from "./active-map";
import { chapterArmyLevel } from "./chapter-difficulty";
import { allianceCastleName } from "./alliance-name";
import { initiativeOrder } from "./initiative";
import { generateStatistics } from "./progression";
import { hashSeed } from "./rng";
import { makeClassUnit } from "./units";
import type { Campaign, Unit } from "./types";
import type { CampBattle } from "./camp-battle";

type ChapterThreeStage =
  "journey" | "arrival" | "battle" | "installation" | "complete";
export type ChapterThree = {
  stage: ChapterThreeStage;
  ready: (1 | 2)[];
  opened: number[];
  camp: CampBattle;
  worldStop: "2" | "3";
  castleName?: string;
  nextChapter?: 4;
};

export function castlePlanState(opened: readonly number[]) {
  const layout = createPlanState(castlePlan);
  for (const id of opened)
    if (!openPlanDoor(layout, id, "destroy"))
      throw Error("Porte du château invalide");
  return layout;
}

const doorCells = new Map(
  castlePlan.doors.map((door) => [door.id, objectCells(castlePlan, door)]),
);

export function castleFloorExists(x: number, y: number) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x >= 0 &&
    x < castlePlan.width &&
    y >= 0 &&
    y < castlePlan.height &&
    !!castlePlan.cells[y * castlePlan.width + x].walk
  );
}

export function syncCastleMap(opened: readonly number[]) {
  activateMap("castle");
  const layout = castlePlanState(opened);
  map.forEach((cell, index) => {
    cell.walk = planWalkable(layout, index);
    cell.opaque = castlePlan.cells[index].opaque || !cell.walk;
  });
}

export function startChapterThree(s: Campaign) {
  if (
    s.chapter3 ||
    s.developmentTest ||
    s.alliancePostlude?.stage !== "complete" ||
    s.campBattle?.stage !== "complete"
  )
    return false;
  s.chapter3 = {
    stage: "journey",
    ready: [],
    opened: [],
    camp: s.campBattle,
    worldStop: "2",
  };
  return true;
}

function beginCastleBattle(s: Campaign) {
  const progress = s.chapter3!;
  s.mapId = "castle";
  delete s.campBattle;
  delete s.committedMove;
  delete s.encounterContinuation;
  s.banners = [];
  syncCastleMap(progress.opened);
  const deployed = s.units.filter(
    (u) => u.owner !== 0 && !u.campAlly && !u.summonedBy,
  );
  const entry = map
    .filter((c) => c.walk && c.y >= 27 && Math.abs(c.x - 20.5) <= 5)
    .sort((a, b) => a.y - b.y || Math.abs(a.x - 20.5) - Math.abs(b.x - 20.5));
  const living = deployed.filter((u) => u.hp > 0);
  living.forEach((u, i) => {
    Object.assign(u, {
      x: entry[i].x,
      y: entry[i].y,
      fortified: false,
      movedDistance: 0,
    });
    delete u.aiTargetId;
    delete u.trophyMoveOrigin;
  });
  for (const u of deployed.filter((u) => u.hp <= 0))
    Object.assign(u, { x: entry[0].x, y: entry[0].y });
  const level = chapterArmyLevel(s);
  const occupied = new Set(living.map((u) => key(u.x, u.y)));
  const enemies = castlePlan.objects
    .filter((o) => o.type === "room")
    .flatMap((room, i) => {
      const center = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
      const position = objectCells(castlePlan, room)
        .filter(
          (k) =>
            castlePlan.building.has(k) &&
            castlePlan.cells[k].walk &&
            !castlePlan.cells[k].interactive &&
            !occupied.has(k),
        )
        .sort((a, b) => {
          const distance = (k: number) =>
            Math.abs(castlePlan.cells[k].x - center.x) +
            Math.abs(castlePlan.cells[k].y - center.y);
          return distance(a) - distance(b);
        })[0];
      if (position === undefined) return [];
      occupied.add(position);
      const { x, y } = castlePlan.cells[position];
      const enemy = makeClassUnit(
        `c3-sans-repos-${i}`,
        0,
        1,
        i % 2 ? "sans_axe" : "skeleton",
        "Sans-Repos",
        x,
        y,
      );
      generateStatistics(enemy, {
        role: "ordinary",
        level,
        seed: hashSeed(`${s.seed}:${enemy.id}`),
      });
      return [enemy];
    });
  s.units = [...deployed, ...enemies];
  const queue = initiativeOrder(s.units);
  s.common = { round: 1, index: 0, queue };
  s.fronts = [structuredClone(s.common), structuredClone(s.common)];
  s.initiativeVersion = 2;
  s.merged = true;
  s.phase = "battle";
  for (const p of s.players) {
    p.visible = [];
    p.explored = [];
    p.camera = { x: 12, y: 22 };
  }
  progress.stage = "battle";
}

export function advanceChapterThree(
  s: Campaign,
  stage: ChapterThreeStage,
  owner?: 1 | 2,
) {
  const c = s.chapter3;
  if (
    !c ||
    c.stage !== stage ||
    !["journey", "arrival", "installation"].includes(stage)
  )
    return false;
  if (owner && c.ready.includes(owner)) return false;
  c.ready = owner ? [...c.ready, owner] : [1, 2];
  if (c.ready.length < 2) return true;
  c.ready = [];
  if (stage === "journey") {
    c.worldStop = "3";
    c.stage = "arrival";
  } else if (stage === "arrival") {
    beginCastleBattle(s);
  } else {
    c.stage = "complete";
    c.castleName = allianceCastleName(s.allianceName!);
    c.nextChapter = 4;
  }
  return true;
}

export function breakCastleDoor(s: Campaign, unit: Unit, x: number, y: number) {
  if (s.chapter3?.stage !== "battle") return false;
  const door = castlePlan.doors.find((d) =>
    doorCells.get(d.id)!.includes(key(x, y)),
  );
  if (!door || s.chapter3.opened.includes(door.id)) return false;
  if (
    !doorCells
      .get(door.id)!
      .some(
        (k) =>
          Math.abs((k % castlePlan.width) - unit.x) +
            Math.abs(Math.floor(k / castlePlan.width) - unit.y) ===
          1,
      )
  )
    return false;
  const layout = castlePlanState(s.chapter3.opened);
  if (!openPlanDoor(layout, door.id, "destroy")) return false;
  s.chapter3.opened.push(door.id);
  syncCastleMap(s.chapter3.opened);
  return true;
}

export function checkCastleVictory(s: Campaign) {
  if (
    s.chapter3?.stage !== "battle" ||
    s.units.some((u) => u.owner === 0 && u.hp > 0)
  )
    return;
  s.chapter3.stage = "installation";
  s.phase = "summary";
}

export function validateChapterThree(s: Campaign) {
  const c = s.chapter3;
  if (!c) {
    if (s.mapId === "castle") throw Error("Chapitre III absent");
    return;
  }
  if (
    !["journey", "arrival", "battle", "installation", "complete"].includes(
      c.stage,
    ) ||
    s.alliancePostlude?.stage !== "complete" ||
    c.camp?.stage !== "complete" ||
    !Array.isArray(c.ready) ||
    c.ready.length > 1 ||
    c.ready.some((id) => id !== 1 && id !== 2) ||
    !Array.isArray(c.opened) ||
    c.opened.length > castlePlan.doors.length ||
    c.worldStop !== (c.stage === "journey" ? "2" : "3") ||
    (["journey", "arrival"].includes(c.stage)
      ? s.mapId !== "camp-battle"
      : s.mapId !== "castle") ||
    (c.stage === "complete" &&
      (c.nextChapter !== 4 ||
        c.castleName !== allianceCastleName(s.allianceName!)))
  )
    throw Error("Progression du chapitre III invalide");
  if (s.mapId === "castle") syncCastleMap(c.opened);
}
