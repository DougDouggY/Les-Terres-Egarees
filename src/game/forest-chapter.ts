import { chapterArmyLevel } from "./chapter-difficulty";
import { hashSeed } from "./rng";
import { namedRecruitPaths } from "../data/recruit-paths";
import { beginChapterTwo } from "./chapter2";
import { ensurePortraits } from "./portraits";
import { gainLevel, generateStatistics } from "./progression";
import { patrolDeployment, commitPatrol } from "./patrol-staging";
import type { Campaign, Unit } from "./types";
import type { ForestSceneId } from "../data/forest-chapter";
import {
  activateMap,
  cell,
  distance,
  key,
  map,
  MAP_REVISION,
} from "./active-map";
import { makeClassUnit } from "./units";
import { discoverUnit, classes } from "./classes";
import {
  initiativeOrder,
  globalInitiative,
  insertInitiative,
} from "./initiative";
import { claimRecruit, ownerForFaction } from "./recruitment";
import { visibility } from "./vision";
export type PatrolChoice = "travelers" | "storm";
export type ForestProgress = {
  ambushGuardId?: string;
  ambushResolved?: boolean;
  stagingVersion?: 2 | 3;
  confirmedBy?: (1 | 2)[];
  voteRevision?: number;
  stage:
    | "introduction"
    | "choice"
    | "deployment"
    | "battle"
    | "recruitment"
    | "cave"
    | "complete";
  votes: Partial<Record<1 | 2, PatrolChoice>>;
  choice?: PatrolChoice;
  geraudRecruited?: boolean;
  talkActorId?: string;
  completed: ForestSceneId[];
};
export function forestScene(
  s: Campaign,
  id: import("../data/prologue").ChapterSceneId,
) {
  s.chapter1 ??= { started: true, completed: [] };
  s.chapter1.pending = { id, owner: ownerForFaction(s, "knight"), page: 0 };
  s.scene = "chapter1:" + id;
  s.scenePage = 0;
}
export function recruitWitch(s: Campaign) {
  const owner = ownerForFaction(s, "knight");
  if (s.units.some((u) => u.id === "story-witch")) return;
  claimRecruit(s, { id: "story-witch", eligibility: "knight" }, owner);
  const lead =
    s.units.find((u) => u.owner === owner && u.leader && u.hp > 0) ??
    s.units.find((u) => u.owner === owner && u.hp > 0)!;
  const free = map
    .filter(
      (c) =>
        c.walk && !s.units.some((u) => u.hp > 0 && u.x === c.x && u.y === c.y),
    )
    .sort(
      (a, b) =>
        distance(a, lead) - distance(b, lead) || key(a.x, a.y) - key(b.x, b.y),
    )[0];
  if (!free) throw Error("Aucune case pour la sorcière");
  const witch = makeClassUnit(
    "story-witch",
    owner,
    owner,
    "sorcerer",
    "Maëlys",
    free.x,
    free.y,
    "female",
  );
  generateStatistics(witch, {
    role: "recruitable",
    level: 3,
    seed: hashSeed(`${s.seed}:${witch.id}`),
  });
  s.units.push(witch);
  ensurePortraits(s);
  discoverUnit(s, witch, true);
  insertInitiative(s, [witch.id]);
}
/** No roster reconstruction: actual heroes, fallen units, levels, XP and equipment survive. */
export function beginForestChapter(s: Campaign) {
  if (s.forestChapter) return false;
  recruitWitch(s);
  s.units = s.units.filter((u) => u.owner !== 0 && !u.summonedBy);
  s.mapId = "forest-compact";
  activateMap("forest-compact");
  s.mapRevision = MAP_REVISION;
  s.banners = [];
  delete s.committedMove;
  delete s.encounterContinuation;
  // A compact two-abreast march on the existing two-cell-wide trail.
  const ordered = s.units
    .slice()
    .sort((a, b) => Number(b.leader) - Number(a.leader));
  ordered.forEach((u, i) => {
    u.x = 8 - Math.floor(i / 2);
    u.y = 9 + (i % 2);
    if (u.hp > 0) u.hp = u.maxHp;
    u.movedDistance = 0;
    u.fortified = false;
    u.arriving = false;
    delete u.aiTargetId;
  });
  const armyLevel = chapterArmyLevel(s);
  const deployment = patrolDeployment.map(
    (d) => [d.id, d.cls, d.spawn[0], d.spawn[1]] as const,
  );
  for (const [id, cls, x, y] of deployment) {
    const u = makeClassUnit(
      id,
      0,
      1,
      cls,
      id === "geraud"
        ? "Géraud"
        : id === "valdren-captain"
          ? "Capitaine Aldric"
          : classes[cls].name,
      x,
      y,
      "male",
      cls === "squire" ? [...namedRecruitPaths.geraud.choices] : undefined,
    );
    generateStatistics(u, {
      seed: hashSeed(`${s.seed}:${u.id}`),
      role:
        id === "geraud"
          ? "recruitable"
          : id === "valdren-captain"
            ? "boss"
            : "ordinary",
      level:
        id === "geraud"
          ? 1
          : id === "valdren-captain"
            ? Math.min(20, armyLevel + 2)
            : ["valdren-6", "valdren-9"].includes(id)
              ? Math.min(20, armyLevel + 1)
              : Number(id.split("-").at(-1)) % 2
                ? armyLevel - 1
                : armyLevel,
    });
    u.hasPersonalName = id === "geraud" || id === "valdren-captain";
    if (id !== "geraud") u.factionLabel = "Valdren";
    u.potions = 0;
    const d = patrolDeployment.find((d) => d.id === id)!;
    u.enemyAI =
      id === "valdren-captain"
        ? { mode: "boss", initialHp: u.hp, awakened: false }
        : { mode: d.group === "vanguard" ? "active" : "zone", group: d.group };
    s.units.push(u);
  }
  ensurePortraits(s);
  s.enemyGroups = {
    middle: { active: false, zone: { x: 16, y: 0, w: 11, h: 20 } },
    rear: { active: false, zone: { x: 22, y: 0, w: 12, h: 20 } },
  };
  s.merged = true;
  s.chapterMode = "cooperative";
  s.phase = "battle";
  s.forestChapter = {
    stagingVersion: 3,
    stage: "introduction",
    votes: {},
    completed: [],
  };
  s.common = { round: 1, index: 0, queue: initiativeOrder(s.units) };
  s.initiativeVersion = 2;
  s.fronts = [structuredClone(s.common), structuredClone(s.common)];
  delete s.previousInitiative;
  for (const p of s.players) {
    p.visible = [];
    p.explored = [];
    p.camera = { x: 0, y: 3 };
    p.journal.push("Chapitre 1 — Pour ne pas oublier");
  }
  visibility(s);
  forestScene(s, "c1-title");
  return true;
}
export function votePatrol(s: Campaign, owner: 1 | 2, choice: PatrolChoice) {
  const f = s.forestChapter;
  if (
    !f ||
    f.stage !== "choice" ||
    s.chapter1?.pending?.id !== "c1-choice" ||
    ![1, 2].includes(owner) ||
    !["travelers", "storm"].includes(choice)
  )
    throw Error("Choix indisponible");
  if (f.votes[owner] !== choice) {
    f.voteRevision = (f.voteRevision ?? 0) + 1;
    f.confirmedBy = [];
  }
  f.votes[owner] = choice;
  return false;
}
export function confirmPatrol(
  s: Campaign,
  owner?: 1 | 2,
  expected?: { choice: PatrolChoice; revision: number },
) {
  const f = s.forestChapter;
  if (
    !f ||
    f.stage !== "choice" ||
    s.chapter1?.pending?.id !== "c1-choice" ||
    !f.votes[1] ||
    f.votes[1] !== f.votes[2]
  )
    throw Error("Les deux joueurs doivent choisir la même réponse.");
  if (
    expected &&
    (expected.choice !== f.votes[1] ||
      expected.revision !== (f.voteRevision ?? 0))
  )
    return false;
  if (owner !== undefined && ![1, 2].includes(owner))
    throw Error("Joueur invalide");
  const readers = owner ? [owner] : ([1, 2] as const);
  f.confirmedBy ??= [];
  for (const r of readers)
    if (!f.confirmedBy.includes(r)) f.confirmedBy.push(r);
  if (f.confirmedBy.length < 2) return false;
  f.choice = f.votes[1];
  f.stage = "introduction";
  forestScene(s, f.choice === "storm" ? "c1-storm" : "c1-travelers");
  return true;
}
export function canTalkGeraud(s: Campaign, u: Unit) {
  const g = s.units.find((t) => t.id === "geraud");
  return !!(
    s.forestChapter?.stage === "battle" &&
    s.forestChapter.choice === "storm" &&
    !s.forestChapter.geraudRecruited &&
    !s.scene &&
    s.phase === "battle" &&
    u.hp > 0 &&
    u.owner === ownerForFaction(s, "knight") &&
    globalInitiative(s).queue[globalInitiative(s).index] === u.id &&
    g?.owner === 0 &&
    g.hp > 0 &&
    distance(u, g) === 1
  );
}
export function talkGeraud(s: Campaign, u: Unit) {
  if (!canTalkGeraud(s, u)) throw Error("Géraud ne peut pas être abordé.");
  s.committedMove = u.id;
  s.forestChapter!.talkActorId = u.id;
  s.forestChapter!.stage = "recruitment";
  forestScene(s, "c1-recruit");
}
export function finishForestScene(s: Campaign, id: ForestSceneId) {
  const f = s.forestChapter!;
  f.completed.push(id);
  if (id === "c1-title") forestScene(s, "c1-warning");
  else if (id === "c1-warning") {
    if (f.stagingVersion === 3) {
      forestScene(s, "c1-approach");
      return;
    }
    commitPatrol(s, "approach");
    f.stage = "choice";
    forestScene(s, "c1-choice");
  } else if (id === "c1-travelers") {
    const guard = s.units.find(
      (u) => u.id === "valdren-1" && u.owner === 0 && u.hp > 0,
    );
    const witch = s.units.find((u) => u.id === "story-witch" && u.hp > 0);
    if (guard && witch) {
      f.ambushGuardId = guard.id;
      forestScene(s, "c1-ambush");
    } else {
      f.stage = "deployment";
      forestScene(s, "c1-deploy");
    }
  } else if (id === "c1-ambush") {
    const guard = s.units.find((u) => u.id === f.ambushGuardId);
    if (guard) {
      guard.hp = 0;
      for (const q of [s.common, ...s.fronts]) {
        const at = q.queue.indexOf(guard.id);
        if (at >= 0) {
          q.queue.splice(at, 1);
          if (at < q.index) q.index--;
          q.index = Math.max(0, Math.min(q.index, q.queue.length - 1));
        }
      }
    }
    f.ambushResolved = true;
    f.stage = "deployment";
    forestScene(s, "c1-deploy");
  } else if (id === "c1-storm") {
    if (f.stagingVersion) {
      f.stage = "deployment";
      forestScene(s, "c1-deploy");
    } else f.stage = "battle";
  } else if (id === "c1-approach") {
    commitPatrol(s, "approach");
    forestScene(s, "c1-captain");
  } else if (id === "c1-captain") {
    f.stage = "choice";
    forestScene(s, "c1-choice");
  } else if (id === "c1-deploy") {
    commitPatrol(s, "deployment");
    f.stage = "battle";
    visibility(s);
  } else if (id === "c1-recruit") {
    const g = s.units.find((u) => u.id === "geraud")!;
    const owner = ownerForFaction(s, "knight");
    claimRecruit(s, { id: "geraud", eligibility: "knight" }, owner);
    const level = Math.min(
      classes[g.classId!].maxLevel,
      chapterArmyLevel(s, owner, 1),
    );
    const growth = {
      seed: hashSeed(`${g.statSeed ?? s.seed}:geraud-recruitment`),
    };
    while (g.level < level) gainLevel(growth, g);
    // Keep his initiative slot, equipment and existing wounds.
    g.owner = owner;
    g.front = owner;
    delete g.aiTargetId;
    f.geraudRecruited = true;
    f.stage = "battle";
    discoverUnit(s, g, true);
    visibility(s);
  } else if (["c1-cave", "c1-after-storm", "c1-after-travelers"].includes(id)) {
    f.stage = "complete";
    beginChapterTwo(s);
  }
}
export function forestEncounter(s: Campaign) {
  const f = s.forestChapter;
  if (!f || s.scene || s.phase !== "battle" || f.stage !== "battle")
    return false;
  if (s.units.some((u) => u.owner === 0 && u.hp > 0)) return false;
  f.stage = "cave";
  forestScene(
    s,
    f.choice === "storm" ? "c1-after-storm" : "c1-after-travelers",
  );
  return true;
}
/** Isolated test state: no persistence or normal-save writes occur in this helper. */
export function prepareChapterOneTest(s: Campaign) {
  s.developmentTest = "chapter-one";
  s.chapter1 = {
    started: true,
    completed: [
      "prologue",
      "arrival-1",
      "arrival-2",
      "ruins-1",
      "ruins-2",
      "meeting",
    ],
    allied: true,
  };
  s.merged = true;
  s.phase = "battle";
  s.events = ["meeting", "horde", "storm", "victory"];
  for (const u of s.units) if (u.owner === 0) u.hp = 0;
  forestScene(s, "alliance"); // legacy prologue finale uses the shared director
  return s;
}

/** A resolved story exchange; never rolls RNG or grants combat XP. State commits after both readers finish. */
export function maelysAmbush(s: Campaign) {
  const guard = s.units.find((u) => u.id === s.forestChapter?.ambushGuardId);
  const witch = s.units.find((u) => u.id === "story-witch");
  if (!guard || !witch)
    throw Error("Interlocuteurs de la scène de Maëlys absents");
  return {
    guard,
    witch,
    strikes: [
      {
        attacker: guard.id,
        defender: witch.id,
        damage: 0,
        hpAfter: witch.hp,
        hit: false,
        blocked: false,
        critical: false,
      },
      {
        attacker: witch.id,
        defender: guard.id,
        damage: guard.hp,
        hpAfter: 0,
        hit: true,
        blocked: false,
        critical: true,
        counter: true,
      },
    ],
  };
}
