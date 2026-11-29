import { ecorcheurs } from "../data/ecorcheurs";
import { classes } from "../data/classes";
import { hashSeed } from "./rng";
import type { Campaign, Unit } from "./types";
export type TrophyJournal = {
  runId: string;
  counters: Record<string, number>;
  claimed: string[];
  owners?: Partial<Record<1 | 2, Record<string, number>>>;
  battles?: Record<string, { deaths: number; won: boolean }>;
  winStreak?: number;
};
export function trophiesEligible(s: Campaign) {
  return !s.sandbox && !s.unitReview && !s.developmentTest;
}
export function beginTrophyJournal(s: Campaign, id: string) {
  if (trophiesEligible(s))
    s.trophyJournal ??= {
      runId: id,
      counters: {},
      claimed: [],
      owners: { 1: {}, 2: {} },
    };
}
export function legacyTrophyRunId(s: Campaign) {
  return `legacy-${hashSeed(JSON.stringify([s.factions, ...s.units.filter((u) => /^p[12]a$/.test(u.id)).map((u) => [u.id, u.name, u.portraitId, u.individualVariation])]))}`;
}
export function trophyEvent(
  s: Campaign,
  event: string,
  amount = 1,
  owner?: number,
) {
  const j = s.trophyJournal;
  if (
    !j ||
    !trophiesEligible(s) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    return;
  j.counters[event] = (j.counters[event] ?? 0) + amount;
  j.owners ??= { 1: {}, 2: {} };
  for (const p of [1, 2] as const)
    if (owner === undefined || owner === p) {
      const c = (j.owners[p] ??= {});
      c[event] = (c[event] ?? 0) + amount;
    }
}
export function trophyJournalForOwner(
  j: TrophyJournal,
  owner?: 1 | 2,
): TrophyJournal {
  return owner
    ? {
        ...j,
        runId: `${j.runId}:owner-${owner}`,
        counters: j.owners?.[owner] ?? {},
      }
    : j;
}
export const playerTrophyUnit = (u: Unit) =>
  u.owner !== 0 && !u.campAlly && !u.summonedBy;
export function trophyOnce(
  s: Campaign,
  id: string,
  condition: boolean,
  owner?: number,
  counter = id,
) {
  const j = s.trophyJournal;
  if (!j || !condition || j.claimed.includes(id)) return;
  j.claimed.push(id);
  trophyEvent(s, counter, 1, owner);
}
export const trophyBattleId = (s: Campaign) =>
  s.campBattle ? "chapter-2" : s.forestChapter ? "chapter-1" : "prologue";
const stage = (u: Unit) =>
  classes[u.classId ?? (u.kind === "skeleton" ? "skeleton" : "raider")]?.stage;
export const effectiveTrophyLevel = (u: Unit) =>
  u.level + (stage(u) === "advanced" ? 30 : stage(u) === "recruit" ? 0 : 10);
export function observeStoryTrophies(s: Campaign) {
  if (!s.trophyJournal || !trophiesEligible(s)) return;
  for (const owner of [1, 2] as const)
    trophyOnce(
      s,
      s.factions[owner - 1] === "north" ? "storm-drakkar" : "storm-convoy",
      !!s.chapter1?.complete,
      owner,
    );
  const g = s.units.find((u) => u.id === "geraud");
  trophyOnce(s, "geraud", !!s.forestChapter?.geraudRecruited, g?.owner);
  trophyOnce(s, "prison-burned", s.campBattle?.prison === "burned");
  trophyOnce(
    s,
    "ally-fallen",
    s.units.some(
      (u) => u.id === ecorcheurs.chief.id && u.campAlly && u.campDowned,
    ),
  );
  for (const owner of [1, 2] as const)
    trophyOnce(
      s,
      `wreck-${owner}`,
      s.events.includes(
        `wreck-searched-${owner === s.factions.indexOf("north") + 1 ? 1 : 2}`,
      ),
      owner,
      "wreck",
    );
  for (const u of s.units.filter(playerTrophyUnit)) {
    trophyOnce(s, `level-ten-${u.id}`, u.level >= 10, u.owner, "level-ten");
    trophyOnce(
      s,
      `base-twenty-${u.id}`,
      stage(u) === "base" && u.level >= 20,
      u.owner,
      "base-twenty",
    );
    trophyOnce(
      s,
      `advanced-twenty-${u.id}`,
      stage(u) === "advanced" && u.level >= 20,
      u.owner,
      "advanced-twenty",
    );
    trophyOnce(
      s,
      `geraud-legend-${u.id}`,
      u.id === "geraud" &&
        !!u.trophyCareer?.noviceComplete &&
        !!u.trophyCareer?.baseComplete &&
        stage(u) === "advanced" &&
        u.level >= 20,
      u.owner,
      "geraud-legend",
    );
  }
  const battle = trophyBattleId(s);
  const j = s.trophyJournal;
  if (s.phase === "battle" && !s.scene) {
    j.battles ??= {};
    j.battles[battle] ??= { deaths: 0, won: false };
  }
  for (const [id, victory] of [
    ["prologue", !!s.chapter1?.complete],
    [
      "chapter-1",
      !!s.chapter2 ||
        ["cave", "complete"].includes(s.forestChapter?.stage ?? ""),
    ],
    ["chapter-2", ["cleared", "complete"].includes(s.campBattle?.stage ?? "")],
  ] as const) {
    const b = j.battles?.[id];
    if (!victory || !b || b.won) continue;
    b.won = true;
    if (b.deaths) {
      trophyEvent(s, "costly-victory");
      j.winStreak = 0;
    } else {
      j.winStreak = (j.winStreak ?? 0) + 1;
      if (j.winStreak === 5) trophyEvent(s, "five-perfect");
    }
  }
}
export function recordCombatTrophies(
  s: Campaign,
  a: Unit,
  b: Unit,
  t: {
    hit: boolean;
    critical: boolean;
    parried?: boolean;
    damage: number;
    hpAfter: number;
    forecast?: { hit: number };
  },
  before: number,
) {
  if (!s.trophyJournal || !trophiesEligible(s)) return;
  if (playerTrophyUnit(a)) {
    if (t.hit && t.critical && !t.parried)
      trophyEvent(s, "critical", 1, a.owner);
    if (t.hit && t.forecast && t.forecast.hit <= 10)
      trophyEvent(s, "lucky-hit", 1, a.owner);
    if (!t.hit && t.forecast && t.forecast.hit >= 95)
      trophyEvent(s, "unlucky-miss", 1, a.owner);
  }
  if (playerTrophyUnit(b)) {
    const c = (b.trophyCombatSeries ??= { dodge: 0, parry: 0 });
    c.dodge = !t.hit ? c.dodge + 1 : 0;
    c.parry = t.parried ? c.parry + 1 : 0;
    if (c.dodge === 3) trophyEvent(s, "triple-dodge", 1, b.owner);
    if (c.parry === 3) trophyEvent(s, "triple-parry", 1, b.owner);
    if (t.hit && t.damage > 0 && t.hpAfter === 1)
      trophyEvent(s, "one-hp", 1, b.owner);
  }
  if (before > 0 && b.hp <= 0 && b.campDowned) {
    if (b.id === ecorcheurs.chief.id) trophyOnce(s, "ally-fallen", true);
    return;
  }
  if (before > 0 && b.hp <= 0 && playerTrophyUnit(b)) {
    trophyEvent(s, "first-loss", 1, b.owner);
    if (b.level >= 20) trophyEvent(s, "veteran-loss", 1, b.owner);
    const j = s.trophyJournal;
    j.battles ??= {};
    const x = (j.battles[trophyBattleId(s)] ??= { deaths: 0, won: false });
    x.deaths++;
    j.winStreak = 0;
  }
  if (before > 0 && b.hp <= 0 && b.owner === 0 && playerTrophyUnit(a)) {
    const c = classes[b.classId ?? "skeleton"],
      faction = c?.faction;
    if (faction === "enemy") trophyEvent(s, "kills-sans", 1, a.owner);
    else if (faction === "knight") trophyEvent(s, "kills-kingdom", 1, a.owner);
    else if (faction === "north")
      trophyEvent(s, "kills-ecorcheurs", 1, a.owner);
    if (
      a.id === "geraud" &&
      b.id === "valdren-captain" &&
      s.forestChapter?.stage === "battle"
    )
      trophyEvent(s, "past-blood", 1, a.owner);
    if (effectiveTrophyLevel(b) - effectiveTrophyLevel(a) >= 5)
      trophyEvent(s, "goliath", 1, a.owner);
    a.trophyBattleKills ??= {};
    const count = (a.trophyBattleKills[trophyBattleId(s)] ?? 0) + 1;
    a.trophyBattleKills[trophyBattleId(s)] = count;
    if (count === 5) trophyEvent(s, "solo-five", 1, a.owner);
  }
}
