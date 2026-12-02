import type { Campaign, Unit } from "./types";
import { map, distance } from "./active-map";
import { hydrateClass, validateRecruit, classes } from "./classes";
import { validateGear } from "./gear";
export const deploymentLimit = 6;
export const armyRoster = (s: Campaign, owner?: 1 | 2) =>
  [...s.units, ...(s.armyReserve ?? [])].filter(
    (u) =>
      u.owner !== 0 &&
      !u.campAlly &&
      !u.summonedBy &&
      (owner === undefined || u.owner === owner),
  );
export function setArmyReserve(
  s: Campaign,
  owner: 1 | 2,
  id: string,
  reserve: boolean,
) {
  if (
    !["summary", "camp"].includes(s.phase) ||
    s.scene ||
    typeof reserve !== "boolean"
  )
    return false;
  const source = reserve ? s.units : (s.armyReserve ?? []),
    u = source.find((u) => u.id === id);
  if (
    !u ||
    u.owner !== owner ||
    u.campAlly ||
    u.summonedBy ||
    u.hp <= 0 ||
    u.leader
  )
    return false;
  if (reserve) {
    s.units = s.units.filter((t) => t.id !== id);
    (s.armyReserve ??= []).push(u);
    for (const front of [s.common, ...s.fronts]) {
      front.queue = front.queue.filter((t) => t !== id);
      front.index = Math.min(front.index, Math.max(0, front.queue.length - 1));
    }
  } else {
    if (
      s.units.filter(
        (t) => t.owner === owner && t.hp > 0 && !t.campAlly && !t.summonedBy,
      ).length >= deploymentLimit
    )
      return false;
    const leader = s.units.find((t) => t.owner === owner && t.leader) ?? u;
    const place = map
      .filter(
        (c) =>
          c.walk &&
          !s.units.some((t) => t.hp > 0 && t.x === c.x && t.y === c.y),
      )
      .sort((a, b) => distance(a, leader) - distance(b, leader))[0];
    if (!place) return false;
    u.x = place.x;
    u.y = place.y;
    s.armyReserve = (s.armyReserve ?? []).filter((t) => t.id !== id);
    s.units.push(u);
  }
  return true;
}
export function addArmyRecruit(s: Campaign, u: Unit) {
  const active = s.units.filter(
    (t) => t.owner === u.owner && !t.campAlly && !t.summonedBy && t.hp > 0,
  ).length;
  if (active >= deploymentLimit) (s.armyReserve ??= []).push(u);
  else {
    const place = map
      .filter(
        (c) =>
          c.walk &&
          !s.units.some((t) => t.hp > 0 && t.x === c.x && t.y === c.y),
      )
      .sort((a, b) => distance(a, u) - distance(b, u))[0];
    if (!place) {
      (s.armyReserve ??= []).push(u);
      return;
    }
    u.x = place.x;
    u.y = place.y;
    s.units.push(u);
  }
}
export function validateArmyReserve(s: Campaign) {
  if (s.armyReserve === undefined) return;
  if (!Array.isArray(s.armyReserve)) throw Error("Réserve de l’armée invalide");
  const ids = new Set(s.units.map((u) => u.id));
  for (const u of s.armyReserve) {
    if (
      !u ||
      typeof u.id !== "string" ||
      ids.has(u.id) ||
      ![1, 2].includes(u.owner) ||
      u.campAlly ||
      u.summonedBy ||
      !classes[u.classId ?? ""] ||
      !Number.isInteger(u.level) ||
      u.level < 1 ||
      u.level > classes[u.classId!].maxLevel ||
      !Number.isFinite(u.hp) ||
      u.hp < 0 ||
      u.hp > u.maxHp
    )
      throw Error("Unité de réserve invalide");
    ids.add(u.id);
    hydrateClass(u);
    validateRecruit(u);
    validateGear(u);
  }
}
