import { addArmyRecruit, armyRoster } from "./army";
import type { Campaign, Unit } from "./types";
import { makeClassUnit } from "./units";
import { generateStatistics, gainLevel } from "./progression";
import { claimRecruit } from "./recruitment";
import { migrateGear } from "./gear";
import { classes } from "./classes";
import { hashSeed } from "./rng";
export type PostludeIntent =
  | { action: "claim"; unit: string }
  | { action: "ready" }
  | { action: "advance" }
  | { action: "name"; name: string };
export type AlliancePostlude = {
  stage: "recruit" | "standards" | "name" | "departure" | "complete";
  revision: number;
  quota: number;
  candidates: Unit[];
  claims: Record<string, 1 | 2>;
  ready: (1 | 2)[];
  name: string;
  version?: 2;
};
import { normaliseAllianceName } from "./alliance-name";
export { normaliseAllianceName, allianceCastleName } from "./alliance-name";
const recruits = [
  ["Eirik", "young_viking", "male"],
  ["Solveig", "raider", "female"],
  ["Bryn", "hunter", "male"],
  ["Yrsa", "shaman", "female"],
  ["Éloi", "man_at_arms", "male"],
  ["Alix", "spearman", "female"],
  ["Lucien", "crossbowman", "male"],
  ["Jeanne", "sorcerer", "female"],
  ["Runa", "nordic_blade", "female"],
  ["Sébastien", "swordsman", "male"],
] as const;
export function recruitmentLevel(s: Campaign) {
  const levels = armyRoster(s)
    .filter((u) => u.hp > 0)
    .map((u) => u.level)
    .sort((a, b) => a - b);
  return Math.max(1, levels[Math.floor(levels.length / 2)] ?? 5);
}
export function beginAlliancePostlude(s: Campaign, quota = 3) {
  if (
    ![2, 3].includes(quota) ||
    s.alliancePostlude ||
    s.campBattle?.stage !== "complete" ||
    s.phase !== "summary" ||
    s.scene
  )
    return false;
  const candidates =
    s.campBattle.prison === "freed"
      ? recruits.map(([name, cls, gender], i) => {
          const u = makeClassUnit(
            "c2-recruit-" + i,
            1,
            1,
            cls,
            name,
            1 + i,
            18,
            gender,
            cls === "young_viking" ? ["raider", "north_warrior"] : undefined,
          );
          generateStatistics(u, {
            role: "recruitable",
            level: cls === "young_viking" ? 1 : recruitmentLevel(s),
            seed: hashSeed(`c2:${s.seed}:${i}`),
          });
          u.potions = 0;
          u.campAlly = true;
          u.neutralTeam = true;
          migrateGear(u);
          return u;
        })
      : [];
  s.alliancePostlude = {
    version: 2,
    stage: candidates.length ? "recruit" : "name",
    quota,
    revision: 0,
    candidates,
    claims: {},
    ready: [],
    name: "",
  };
  return true;
}
/** Upgrade only a choice not yet committed. Existing soldiers are never rerolled. */
export function upgradeAlliancePostlude(s: Campaign) {
  const p = s.alliancePostlude;
  if (!p || p.version === 2) return;
  if (p.stage === "recruit" && p.candidates.length === 8) {
    const fresh: Campaign = { ...s, alliancePostlude: undefined };
    beginAlliancePostlude(fresh, 3);
    for (const u of p.candidates) {
      generateStatistics(u, {
        role: "recruitable",
        level: u.classId === "young_viking" ? 1 : recruitmentLevel(s),
        seed: u.statSeed,
      });
      u.x = 1 + Number(u.id.split("-").at(-1));
      u.y = 18;
    }
    p.candidates.push(...fresh.alliancePostlude!.candidates.slice(8));
    p.quota = 3;
    p.ready = [];
    p.revision++;
  }
  p.version = 2;
}
export function applyPostludeIntent(
  s: Campaign,
  owner: 1 | 2,
  revision: number,
  intent: PostludeIntent,
) {
  const p = s.alliancePostlude;
  if (
    !p ||
    p.stage === "complete" ||
    s.phase !== "summary" ||
    ![1, 2].includes(owner) ||
    revision !== p.revision ||
    !intent
  )
    return false;
  if (intent.action === "claim") {
    if (
      p.stage !== "recruit" ||
      typeof intent.unit !== "string" ||
      !p.candidates.some((u) => u.id === intent.unit)
    )
      return false;
    const previous = p.claims[intent.unit];
    if (previous && previous !== owner) return false;
    if (previous) delete p.claims[intent.unit];
    else {
      if (Object.values(p.claims).filter((v) => v === owner).length >= p.quota)
        return false;
      p.claims[intent.unit] = owner;
    }
    p.ready = [];
    p.revision++;
    return true;
  }
  if (intent.action === "name") {
    if (p.stage !== "name" || typeof intent.name !== "string") return false;
    const name = normaliseAllianceName(intent.name);
    if (
      name.length < 2 ||
      name.length > 40 ||
      !/^[\p{L}\p{M}\p{N} ’'\-]+$/u.test(name)
    )
      return false;
    if (p.name === name) return true;
    p.name = name;
    p.ready = [];
    p.revision++;
    return true;
  }
  if (intent.action === "ready") {
    if (!["recruit", "name"].includes(p.stage)) return false;
    if (
      p.stage === "recruit" &&
      Object.values(p.claims).filter((v) => v === owner).length !== p.quota
    )
      return false;
    if (p.stage === "name" && !p.name) return false;
    if (!p.ready.includes(owner)) p.ready.push(owner);
    if (p.ready.length < 2) return true;
    if (p.stage === "recruit") {
      for (const u of p.candidates) {
        const assigned = p.claims[u.id];
        if (assigned) {
          if (armyRoster(s).some((t) => t.id === u.id)) continue;
          u.owner = assigned;
          u.front = assigned;
          u.campAlly = false;
          u.neutralTeam = false;
          claimRecruit(s, { id: u.id, eligibility: "either" }, assigned);
          addArmyRecruit(s, structuredClone(u));
        }
      }
      p.stage = "standards";
    } else {
      s.allianceName = p.name;
      p.stage = "departure";
    }
    p.ready = [];
    p.revision++;
    return true;
  }
  if (
    intent.action === "advance" &&
    ["standards", "departure"].includes(p.stage)
  ) {
    if (!p.ready.includes(owner)) p.ready.push(owner);
    if (p.ready.length < 2) return true;
    p.stage = p.stage === "standards" ? "name" : "complete";
    if (p.stage === "complete") {
      const allied = s.units.filter((u) => u.campAlly);
      s.resistanceRoster = [
        ...(s.resistanceRoster ?? []),
        ...allied,
        ...p.candidates.filter((u) => !p.claims[u.id]),
      ].map((u) => ({
        ...structuredClone(u),
        campAlly: true,
        neutralTeam: false,
      }));
      s.units = s.units.filter((u) => !u.campAlly);
    }
    p.ready = [];
    p.revision++;
    return true;
  }
  return false;
}
export function validateAlliancePostlude(s: Campaign) {
  if (
    s.allianceName !== undefined &&
    (typeof s.allianceName !== "string" ||
      s.allianceName.length < 2 ||
      s.allianceName.length > 40 ||
      !/^[\p{L}\p{M}\p{N} ’'\-]+$/u.test(s.allianceName))
  )
    throw Error("Nom de l’alliance invalide");
  if (
    s.resistanceRoster !== undefined &&
    (!Array.isArray(s.resistanceRoster) ||
      s.resistanceRoster.some(
        (u) =>
          !u ||
          typeof u.id !== "string" ||
          !classes[u.classId ?? ""] ||
          !Number.isInteger(u.level) ||
          u.level < 1 ||
          u.level > classes[u.classId!].maxLevel ||
          !u.campAlly,
      ))
  )
    throw Error("Résistance alliée invalide");
  const p = s.alliancePostlude;
  if (!p) return;
  if (
    (s.chapter3?.camp ?? s.campBattle)?.stage !== "complete" ||
    !["recruit", "standards", "name", "departure", "complete"].includes(
      p.stage,
    ) ||
    ![2, 3].includes(p.quota) ||
    !Number.isInteger(p.revision) ||
    p.revision < 0 ||
    !Array.isArray(p.candidates) ||
    ![0, 8, 10].includes(p.candidates.length) ||
    !p.claims ||
    typeof p.claims !== "object" ||
    Array.isArray(p.claims) ||
    typeof p.name !== "string" ||
    p.name.length > 40 ||
    !Array.isArray(p.ready) ||
    p.ready.some((v) => ![1, 2].includes(v)) ||
    new Set(p.ready).size !== p.ready.length
  )
    throw Error("Fin du chapitre 2 invalide");
  if (
    ["departure", "complete"].includes(p.stage) &&
    (!p.name || s.allianceName !== p.name)
  )
    throw Error("Accord de l’alliance absent");
  if (
    p.stage !== "recruit" &&
    p.candidates.length &&
    [1, 2].some(
      (owner) =>
        Object.values(p.claims).filter((v) => v === owner).length !== p.quota,
    )
  )
    throw Error("Recrutement non confirmé");
  const ids = new Set(p.candidates.map((u) => u.id));
  if (
    ids.size !== p.candidates.length ||
    p.candidates.some(
      (u) =>
        !u ||
        !/^c2-recruit-[0-9]$/.test(u.id) ||
        !classes[u.classId ?? ""] ||
        !["male", "female"].includes(u.gender ?? ""),
    ) ||
    Object.entries(p.claims).some(
      ([id, v]) => !ids.has(id) || ![1, 2].includes(v),
    ) ||
    [1, 2].some(
      (owner) =>
        Object.values(p.claims).filter((v) => v === owner).length > p.quota,
    )
  )
    throw Error("Recrutement de prisonniers invalide");
}

/** Called only when a later authored encounter brings Rodéric back, never each load. */
export function prepareResistanceReunion(s: Campaign, adversaryLevel: number) {
  if (!Number.isFinite(adversaryLevel)) return [];
  for (const u of s.resistanceRoster ?? []) {
    const rng = { seed: hashSeed(`resistance:${u.id}:${u.level}`) };
    const target = Math.min(
      classes[u.classId!].maxLevel,
      Math.max(u.level, Math.round(adversaryLevel)),
    );
    while (u.level < target) gainLevel(rng, u);
    u.hp = u.maxHp;
    u.campAlly = true;
    u.neutralTeam = false;
  }
  return s.resistanceRoster ?? [];
}
