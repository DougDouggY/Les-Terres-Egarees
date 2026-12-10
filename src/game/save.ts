import { castleFloorExists, validateChapterThree } from "./chapter3";
import { validateArmyReserve } from "./army";
import {
  validateAlliancePostlude,
  upgradeAlliancePostlude,
} from "./alliance-postlude";
import { validateGear } from "./gear";
import { validateEquipmentState } from "./equipment-balance";
import { ecorcheurs } from "../data/ecorcheurs";
import { validateCampBattle } from "./camp-battle";
import { ensurePortraits } from "./portraits";
import {
  chapterScenes,
  chapterLines,
  upgradePrologue,
  hydratePrologueMeeting,
} from "./prologue";
import { globalInitiative } from "./initiative";
import { normalizeTeamColors } from "./team-colors";
import {
  classes,
  hydrateClass,
  discoverUnit,
  revealPromotionOptions,
  validateRecruit,
} from "./classes";
import type { Campaign } from "./types";
import { visibility } from "./vision";
import {
  cell,
  key,
  map,
  distance,
  refurbishedWalls,
  MAP_REVISION,
  activateMap,
} from "./active-map";
export function encode(s: Campaign) {
  if (s.phase === "defeat")
    throw Error(
      "La dernière sauvegarde stable est conservée après une défaite",
    );
  if ((s.scene && !s.scene.startsWith("chapter1:")) || s.phase === "intro")
    throw Error("Sauvegarde indisponible pendant une cinématique");
  ensurePortraits(s);
  return JSON.stringify(s);
}
export function decode(raw: string): Campaign {
  const s = JSON.parse(raw);
  s.teamColors = normalizeTeamColors(s.teamColors);
  // Preserve unit identity and portraits while upgrading the former territorial label.
  const captain =
    Array.isArray(s.units) &&
    s.units.find((u: { id: string }) => u.id === "valdren-captain");
  if (captain && captain.name === "Capitaine de Valdren") {
    captain.name = "Capitaine Aldric";
    captain.hasPersonalName = true;
  }

  if (
    s.version !== 1 ||
    !Array.isArray(s.units) ||
    !Array.isArray(s.players) ||
    s.players.length !== 2 ||
    !Array.isArray(s.fronts)
  )
    throw Error("Sauvegarde incompatible");
  if (
    s.mapId !== undefined &&
    !["prologue", "forest", "forest-compact", "camp-battle", "castle"].includes(
      s.mapId,
    )
  )
    throw Error("Carte inconnue");
  activateMap(s.mapId ?? "prologue");
  validateChapterThree(s);
  if (s.forestChapter) {
    const f = s.forestChapter;
    if (
      !["forest", "forest-compact", "camp-battle", "castle"].includes(
        s.mapId,
      ) ||
      ![
        "introduction",
        "choice",
        "deployment",
        "battle",
        "recruitment",
        "cave",
        "complete",
      ].includes(f.stage) ||
      !f.votes ||
      (f.confirmedBy !== undefined &&
        (!Array.isArray(f.confirmedBy) ||
          f.confirmedBy.some((id: unknown) => id !== 1 && id !== 2) ||
          new Set(f.confirmedBy).size !== f.confirmedBy.length)) ||
      (f.voteRevision !== undefined &&
        (!Number.isInteger(f.voteRevision) || f.voteRevision < 0)) ||
      !Array.isArray(f.completed) ||
      Object.entries(f.votes).some(
        ([owner, choice]) =>
          !["1", "2"].includes(owner) ||
          !["travelers", "storm"].includes(choice as string),
      ) ||
      (f.choice !== undefined && !["travelers", "storm"].includes(f.choice))
    )
      throw Error("Progression du chapitre invalide");
  } else if (s.mapId === "forest" || s.mapId === "forest-compact")
    throw Error("Chapitre absent");
  if (s.chapter1?.pending?.id?.startsWith("c2-") && !s.chapter2)
    throw Error("Chapitre II absent");
  if (
    s.chapter1?.pending?.id === "c1-ambush" &&
    (s.forestChapter?.choice !== "travelers" ||
      s.forestChapter.ambushResolved ||
      !s.units.some(
        (u: any) => u.id === s.forestChapter.ambushGuardId && u.hp > 0,
      ))
  )
    throw Error("Scène de Maëlys invalide");
  if (s.chapter2) {
    const c = s.chapter2;
    if (
      !s.forestChapter ||
      ![
        "introduction",
        "cave",
        "visitors",
        "departure",
        "awaiting-battle",
      ].includes(c.stage) ||
      (c.temporaryAlliance !== undefined &&
        typeof c.temporaryAlliance !== "boolean") ||
      !Array.isArray(c.completed) ||
      c.completed.some(
        (id: unknown) =>
          !["c2-title", "c2-cave", "c2-visitors", "c2-depart"].includes(
            id as string,
          ),
      ) ||
      !Array.isArray(c.visitors) ||
      c.visitors.some(
        (u: any) =>
          !u || typeof u.id !== "string" || !u.id.startsWith("c2-flayer-"),
      )
    )
      throw Error("Progression du chapitre II invalide");
  }
  if (s.chapter1?.pending?.id === "c1-cave") {
    s.chapter1.pending.id =
      s.forestChapter?.choice === "storm"
        ? "c1-after-storm"
        : "c1-after-travelers";
    s.chapter1.pending.page = 0;
    s.chapter1.pending.readBy = [];
    s.scene = "chapter1:" + s.chapter1.pending.id;
    s.scenePage = 0;
  }
  // Convert positions and exploration indices before applying revision-5 collisions.
  if ((s.mapRevision ?? 1) < 5) {
    for (const u of s.units) {
      u.x *= 2;
      u.y *= 2;
    }
    for (const p of s.players) {
      const expand = (indices: number[]) =>
        indices.flatMap((k) => {
          const x = (k % 30) * 2,
            y = Math.floor(k / 30) * 2;
          return [key(x, y), key(x + 1, y), key(x, y + 1), key(x + 1, y + 1)];
        });
      p.explored = expand(p.explored);
      p.visible = [];
      p.camera = { x: 0, y: 0 };
    }
  }
  const updatedMap = (s.mapRevision ?? 1) < MAP_REVISION;
  if (updatedMap) {
    const occupied = new Set<number>(
      s.units.filter((u: any) => u.hp > 0).map((u: any) => key(u.x, u.y)),
    );
    let relocated = 0;
    for (const u of s.units)
      if (refurbishedWalls.has(key(u.x, u.y)) && !cell(u.x, u.y)?.walk) {
        const destination = map
          .filter((c) => c.walk && !occupied.has(key(c.x, c.y)))
          .sort(
            (a, b) =>
              distance(a, u) - distance(b, u) || key(a.x, a.y) - key(b.x, b.y),
          )[0];
        if (!destination) throw Error("Mise à jour de carte impossible");
        occupied.delete(key(u.x, u.y));
        u.x = destination.x;
        u.y = destination.y;
        if (u.hp > 0) occupied.add(key(u.x, u.y));
        relocated++;
      }
    if (relocated)
      for (const p of s.players)
        p.journal.push(
          "Le terrain a été réaménagé : les unités concernées ont été replacées au plus près, sans perte de PV ni de progression.",
        );
    s.mapRevision = MAP_REVISION;
  }
  for (const u of s.units) {
    if (u.id === "story-witch" && u.name === "La sorcière") u.name = "Maëlys";
    hydrateClass(u);
    validateRecruit(u);
    if (u.owner !== 0) {
      discoverUnit(s, u, true);
      revealPromotionOptions(s, u);
    }
  }
  if (
    !s.sandbox &&
    s.phase === "battle" &&
    s.chapter1?.started &&
    s.chapter1RulesVersion === undefined
  ) {
    // Existing chapter saves retain their roster, positions and wounds; no surprise spawns on load.
    for (const u of s.units)
      if (u.owner === 0 && /^(e\d+|sanctuary-[01])$/.test(u.id)) {
        const ratio = u.maxHp > 0 ? u.hp / u.maxHp : 0;
        u.maxHp = Math.min(u.maxHp, 18);
        u.hp = Math.min(u.maxHp, Math.ceil(u.maxHp * ratio));
        u.strength = Math.min(u.strength, 5);
        u.defense = Math.min(u.defense, 1);
        u.agility = Math.min(u.agility, 3);
        u.initiative = Math.min(u.initiative, 4);
        u.move = Math.min(u.move, 3);
      }
    s.chapter1RulesVersion = 2;
  }
  if (!s.sandbox && s.chapter1?.started && s.chapter1RulesVersion !== 3) {
    for (const u of s.units)
      if (u.owner === 0 && /^(e\d+|sanctuary-[01])$/.test(u.id)) {
        const replacement = (
          {
            raider: "sans_axe",
            spearman: "sans_spear",
            hunter: "sans_archer",
          } as Record<string, string>
        )[u.classId ?? ""];
        if (replacement) {
          u.classId = replacement;
          u.kind = "skeleton";
          u.name = classes[replacement].name;
          u.carriedWeapons = [...classes[replacement].starter];
          u.activeWeaponId = u.carriedWeapons[0];
          delete u.combatSkinId;
          delete u.visualFallbackClassId;
          hydrateClass(u);
        }
      }
    s.chapter1RulesVersion = 3;
  }
  for (const u of s.units)
    if (/^p[12][bc]$/.test(u.id) && u.name === "Alix" && u.gender === "male")
      u.name = "Armand";
  if (s.phase === "camp") s.phase = "summary";
  if (s.phase === "intro") s.phase = "battle";
  if (s.scene?.startsWith("chapter1:")) {
    const p = s.chapter1?.pending;
    if (
      !p ||
      !chapterScenes.includes(p.id) ||
      s.scene !== "chapter1:" + p.id ||
      !Number.isInteger(p.page) ||
      p.page < 0 ||
      p.page >= chapterLines(s, p.id).length ||
      ![1, 2].includes(p.owner) ||
      (p.readBy !== undefined &&
        (!Array.isArray(p.readBy) ||
          p.readBy.some((id: unknown) => id !== 1 && id !== 2) ||
          new Set(p.readBy).size !== p.readBy.length)) ||
      (p.sceneReadBy !== undefined &&
        (!Array.isArray(p.sceneReadBy) ||
          p.sceneReadBy.some((id: unknown) => id !== 1 && id !== 2) ||
          new Set(p.sceneReadBy).size !== p.sceneReadBy.length))
    )
      throw Error("Scène de chapitre invalide");
  } else if (s.scene && s.scene !== "meeting" && s.scene !== "ending")
    s.scene = null;
  if (s.campBattle) {
    s.campBattle.intro ??= "done";
    for (const u of s.units)
      if (u.id.startsWith("c2-flayer-")) {
        u.campAlly = true;
        if (u.id === ecorcheurs.chief.id) u.name = ecorcheurs.chief.name;
        u.leader = false;
      }
  }
  validateArmyReserve(s);
  validateCampBattle(s);
  validateAlliancePostlude(s);
  upgradeAlliancePostlude(s);
  upgradePrologue(s);
  hydratePrologueMeeting(s);
  ensurePortraits(s);
  validate(s);
  globalInitiative(s);
  if (updatedMap) visibility(s);
  return s;
}
export function validate(s: Campaign) {
  const journal = s.trophyJournal;
  if (
    journal &&
    (typeof journal.runId !== "string" ||
      !journal.runId ||
      journal.runId.length > 120 ||
      ["__proto__", "constructor"].includes(journal.runId) ||
      !journal.counters ||
      typeof journal.counters !== "object" ||
      Array.isArray(journal.counters) ||
      Object.entries(journal.counters).some(
        ([key, n]) =>
          ["__proto__", "constructor"].includes(key) ||
          !Number.isSafeInteger(n) ||
          n < 0,
      ) ||
      !Array.isArray(journal.claimed) ||
      journal.claimed.length > 10000 ||
      journal.claimed.some((id) => typeof id !== "string"))
  )
    throw Error("Journal de trophées invalide");
  const countersValid = (v: unknown) =>
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.entries(v).every(
      ([key, n]) =>
        !["__proto__", "constructor"].includes(key) &&
        Number.isSafeInteger(n) &&
        (n as number) >= 0,
    );
  if (
    journal?.owners &&
    Object.entries(journal.owners).some(
      ([owner, c]) => !["1", "2"].includes(owner) || !countersValid(c),
    )
  )
    throw Error("Attribution de trophées invalide");
  if (
    journal?.battles &&
    Object.values(journal.battles).some(
      (b) =>
        !b ||
        !Number.isSafeInteger(b.deaths) ||
        b.deaths < 0 ||
        typeof b.won !== "boolean",
    )
  )
    throw Error("Suivi de bataille invalide");
  validateEquipmentState(s);
  const occupied = new Set<number>(),
    ids = new Set<string>();
  for (const u of s.units) {
    validateGear(u);
    if (
      u.trophyCombatSeries &&
      (!Number.isSafeInteger(u.trophyCombatSeries.dodge) ||
        u.trophyCombatSeries.dodge < 0 ||
        !Number.isSafeInteger(u.trophyCombatSeries.parry) ||
        u.trophyCombatSeries.parry < 0)
    )
      throw Error("Série de combat invalide");
    if (u.trophyBattleKills && !countersValid(u.trophyBattleKills))
      throw Error("Éliminations de bataille invalides");
    if (
      u.trophyCareer &&
      (typeof u.trophyCareer.noviceComplete !== "boolean" ||
        typeof u.trophyCareer.baseComplete !== "boolean")
    )
      throw Error("Carrière de novice invalide");
    if (ids.has(u.id)) throw Error("Identifiant dupliqué");
    ids.add(u.id);
    if (
      !Number.isInteger(u.x) ||
      !Number.isInteger(u.y) ||
      (!cell(u.x, u.y)?.walk &&
        !(s.mapId === "castle" && u.owner === 0 && castleFloorExists(u.x, u.y)))
    )
      throw Error("Unité hors grille ou sur obstacle");
    if (u.hp > 0) {
      const k = key(u.x, u.y);
      if (occupied.has(k)) throw Error("Unités superposées");
      occupied.add(k);
    }
  }
}
