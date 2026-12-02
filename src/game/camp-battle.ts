import { chapterArmyLevel } from "./chapter-difficulty";
import { generateStatistics } from "./progression";
import { hashSeed } from "./rng";
import { equipmentCondition } from "./gear-condition";
import { trophyEvent, playerTrophyUnit } from "./trophy-events";
import { addGearItem, isGearId, migrateGear, syncGear } from "./gear";
import {
  equipmentBreakChance,
  equipmentRulesEnabled,
  equipmentSalvageChance,
  randomEquipmentPercent,
} from "./equipment-balance";
import { ecorcheurs } from "../data/ecorcheurs";
import { canAttack } from "./combat";
/** Camp events and shared inventory/loot operations. */
import type { Campaign, Unit } from "./types";
import type { DialogueLine } from "../data/prologue";
import { militaryCamp } from "../data/kingdom-camp-military";
import { activateMap, map, W, H, key } from "./active-map";
import { makeClassUnit } from "./units";
import { initiativeOrder } from "./initiative";
import { requireOwnTurn } from "./equipment";
import { forestScene } from "./forest-chapter";
import { ensurePortraits } from "./portraits";
import { registerEnemyMission } from "./ai";
import { gridPath } from "./grid-path";
import { compatibleWeapon, syncWeapon } from "./classes";
import { weaponCatalog } from "../data/weapons";
const terrain = militaryCamp();
export type CampItem = {
  id: string;
  uses?: number;
  shieldUses?: number;
  shieldBroken?: boolean;
  broken?: boolean;
};
export type CampBattle = {
  enemyLevel?: number;
  stage: "battle" | "cleared" | "complete";
  intro?: "arrival" | "pan" | "officer" | "return" | "done";
  roundStarted: number;
  burned: string[];
  spawned: string[];
  deferred: { id: string; building: string; cls: string; round: number }[];
  prison: "locked" | "burned" | "freed";
  secondBrother: "inside" | "outside" | "dead";
  dialogue: DialogueLine[];
  officerExit?: { id: string; x: number; y: number };
  visit?: { actor: string; building: string; items: CampItem[] };
  salvage: { actor: string; enemy: string; items: CampItem[] }[];
  equipmentTrial: true;
  downedAnnounced?: boolean;
};
const line = (unit: Unit | undefined, text: string): DialogueLine => ({
  speaker: unit ? "captain" : "unknown",
  unitId: unit?.id,
  allowDowned: unit?.campDowned || undefined,
  text,
});
function hero(s: Campaign) {
  return (
    s.units.find((u) => u.owner !== 0 && u.hp > 0 && u.leader) ??
    s.units.find((u) => u.owner !== 0 && u.hp > 0)
  );
}
function say(s: Campaign, lines: DialogueLine[]) {
  s.campBattle!.dialogue.push(...lines);
  if (!s.scene && lines.length)
    forestScene(
      s,
      s.campBattle!.intro === "officer" ? "c2-camp-officer" : "c2-camp",
    );
}
function free(s: Campaign, x: number, y: number) {
  return map
    .filter(
      (c) =>
        c.walk && !s.units.some((u) => u.hp > 0 && u.x === c.x && u.y === c.y),
    )
    .sort(
      (a, b) =>
        Math.abs(a.x - x) +
        Math.abs(a.y - y) -
        Math.abs(b.x - x) -
        Math.abs(b.y - y),
    )[0];
}
export function campInventory(u: Unit): CampItem[] {
  if (u.equipment)
    return [
      ...u.equipment.items.map((i) => ({
        id: i.id,
        uses: i.uses,
        ...(i.broken ? { broken: true } : {}),
      })),
      ...Array.from({ length: u.potions }, () => ({ id: "bandages" })),
      ...(u.campTorch ? [{ id: "torch" }] : []),
    ];
  return [
    ...(u.carriedWeapons ?? []).map((id) => ({
      id,
      uses: u.campWeaponUses?.[id] ?? 0,
      ...(weaponCatalog[id]?.visual.includes("shield")
        ? {
            shieldUses: u.shieldUses ?? 0,
            shieldBroken: u.shieldBroken ?? false,
          }
        : {}),
    })),
    ...(u.spareWeapons ?? []).map((item) => ({ ...item })),
    ...Array.from({ length: u.potions }, () => ({ id: "bandages" })),
    ...(u.campTorch ? [{ id: "torch" }] : []),
  ];
}
export const INVENTORY_CAPACITY = 4;
export const campSlots = (u: Unit) =>
  Math.max(0, INVENTORY_CAPACITY - campInventory(u).length);
function spawn(s: Campaign, event: CampBattle["deferred"][number]) {
  const c = s.campBattle!;
  if (c.spawned.includes(event.id) || c.burned.includes(event.building))
    return true;
  const b = terrain.buildings.find((b) => b.id === event.building)!;
  // A blocked doorway delays the sortie; enemies never materialize behind the players.
  const x = b.entry.x,
    y = b.entry.y + 1;
  if (s.units.some((u) => u.hp > 0 && u.x === x && u.y === y)) return false;
  const u = makeClassUnit(
    event.id,
    0,
    1,
    event.cls,
    event.id === "c2-officer-a"
      ? "Officier aîné"
      : event.id === "c2-officer-b"
        ? "Officier cadet"
        : "Soldat du Royaume",
    x,
    y,
  );
  generateStatistics(u, {
    role: event.id.includes("officer") ? "boss" : "ordinary",
    level: Math.min(
      20,
      (c.enemyLevel ?? 3) + (event.id.includes("officer") ? 2 : 0),
    ),
    seed: hashSeed(`${s.seed}:${u.id}`),
  });
  u.hasPersonalName = false;
  u.potions = 0;
  u.enemyAI = { mode: "active" };
  if (event.id.includes("officer")) {
    u.maxHp += 8;
    u.hp = u.maxHp;
    u.strength += 2;
    u.defense += 1;
  }
  if (event.id === "c2-torch") {
    u.campTorch = true;
    u.campTorchEquipped = true;
    u.move = 3;
    u.enemyAI = { mode: "mission", mission: "camp-arsonist" };
    say(s, [
      line(
        hero(s),
        "Attention ! Ce soldat porte une torche. Il se dirige vers le bâtiment des prisonniers !",
      ),
      line(
        u,
        "Vous venez pour les prisonniers ? On va vous les servir à point !",
      ),
    ]);
  }
  s.units.push(u);
  c.spawned.push(event.id);
  if (event.id === "c2-officer-a") {
    say(s, [
      line(u, "Bouge-toi, on se fait attaquer !"),
      line(undefined, "Commence sans moi ! J’enfile mon armure et j’arrive."),
    ]);
    const target = free(s, x + 3, y + 1);
    if (target) c.officerExit = { id: u.id, x: target.x, y: target.y };
  }
  if (event.id === "c2-officer-b") {
    c.secondBrother = "outside";
    say(s, [
      line(u, "J’arrive ! Vous allez regretter d’avoir attaqué notre camp."),
    ]);
  }
  ensurePortraits(s);
  return true;
}
/** Called before the first activation of a round, including round 1. Idempotent on reload. */
export function beginCampRound(s: Campaign) {
  const c = s.campBattle;
  if (
    !c ||
    c.stage !== "battle" ||
    (c.intro && !["officer", "done"].includes(c.intro))
  )
    return;
  const round = s.common.round;
  if (c.roundStarted >= round) return;
  c.roundStarted = round;
  const add = (id: string, building: string, cls: string) =>
    c.deferred.push({ id, building, cls, round });
  if (round === 1) add("c2-officer-a", "officers", "man_at_arms");
  if (round === 7 && c.secondBrother === "inside")
    add("c2-officer-b", "officers", "swordsman");
  if ([2, 4, 6, 8].includes(round))
    add(
      "c2-main-" + round,
      "main-barracks",
      round % 4 ? "spearman" : "crossbowman",
    );
  if (round <= 4)
    add(
      round === 2 ? "c2-torch" : "c2-small-" + round,
      "second-barracks",
      "swordsman",
    );
  c.deferred = c.deferred.filter((e) => !spawn(s, e));
  // No activation has been spent: include new arrivals in the complete round order.
  s.common.queue = initiativeOrder(s.units);
  s.common.index = 0;
}
export function finishCampDialogue(s: Campaign, id = "c2-camp") {
  const c = s.campBattle!;
  c.dialogue = [];
  if (id === "c2-camp-arrival") {
    c.intro = "pan";
    c.dialogue = [line(undefined, "")];
    forestScene(s, "c2-camp-pan");
    return;
  }
  if (id === "c2-camp-pan") {
    c.intro = "officer";
    beginCampRound(s);
    return;
  }
  if (id === "c2-camp-officer") {
    c.intro = "return";
    c.dialogue = [line(undefined, "")];
    forestScene(s, "c2-camp-return");
    return;
  }
  if (id === "c2-camp-return") {
    c.intro = "done";
    for (const p of s.players) p.camera = { x: 0, y: 17 };
  }
  if (c.stage === "complete") {
    s.phase = "summary";
    recoverCampAllies(s);
  }
  if (c.officerExit) {
    const u = s.units.find((u) => u.id === c.officerExit!.id);
    if (
      u &&
      u.hp > 0 &&
      !s.units.some(
        (t) =>
          t.hp > 0 &&
          t.id !== u.id &&
          t.x === c.officerExit!.x &&
          t.y === c.officerExit!.y,
      )
    )
      Object.assign(u, { x: c.officerExit.x, y: c.officerExit.y });
    delete c.officerExit;
  }
}
export function beginCampBattle(s: Campaign) {
  if (s.campBattle || s.chapter2?.stage !== "awaiting-battle") return false;
  activateMap("camp-battle");
  s.mapId = "camp-battle";
  s.units = s.units.filter((u) => u.owner !== 0 && u.hp > 0 && !u.summonedBy);
  for (const u of s.chapter2.visitors)
    if (!s.units.some((t) => t.id === u.id)) {
      u.campAlly = true;
      if (u.id === ecorcheurs.chief.id) u.name = ecorcheurs.chief.name;
      u.leader = false;
      s.units.push(u);
    }
  const enemyLevel = chapterArmyLevel(s);
  const deployed: Unit[] = [];
  for (const u of s.units) {
    const c = map
      .filter(
        (c) => c.walk && !deployed.some((t) => t.x === c.x && t.y === c.y),
      )
      .sort(
        (a, b) =>
          Math.abs(a.x - (u.owner === 1 ? 6 : 9)) +
          Math.abs(a.y - 22) -
          Math.abs(b.x - (u.owner === 1 ? 6 : 9)) -
          Math.abs(b.y - 22),
      )[0];
    u.x = c.x;
    u.y = c.y;
    deployed.push(u);
    u.campWeaponUses ??= {};
    delete u.aiTargetId;
  }
  for (const [i, cls, x, y] of [
    [0, "spearman", 8, 5],
    [1, "crossbowman", 10, 9],
    [2, "man_at_arms", 7, 12],
    [3, "swordsman", 15, 14],
    [4, "spearman", 10, 16],
  ] as const) {
    const u = makeClassUnit(
      "c2-guard-" + i,
      0,
      1,
      cls,
      "Soldat du Royaume",
      x,
      y,
    );
    generateStatistics(u, {
      role: "ordinary",
      level: enemyLevel - (i % 2),
      seed: hashSeed(`${s.seed}:${u.id}`),
    });
    u.potions = i % 3 === 0 ? 1 : 0;
    u.enemyAI = { mode: "active" };
    s.units.push(u);
  }
  s.campBattle = {
    enemyLevel,
    stage: "battle",
    intro: "arrival",
    roundStarted: 0,
    burned: [],
    spawned: [],
    deferred: [],
    prison: "locked",
    secondBrother: "inside",
    dialogue: [],
    salvage: [],
    equipmentTrial: true,
  };
  s.phase = "battle";
  s.scene = null;
  s.merged = true;
  s.enemyGroups = {};
  s.common = { round: 1, index: 0, queue: initiativeOrder(s.units) };
  s.initiativeVersion = 2;
  delete s.committedMove;
  delete s.encounterContinuation;
  for (const p of s.players) {
    p.explored = [];
    p.visible = [];
    p.camera = { x: 0, y: 10 };
  }
  ensurePortraits(s);
  const flayer = s.units.find((u) => u.campAlly && u.hp > 0);
  const witch = s.units.find((u) => u.id === "story-witch" && u.hp > 0);
  const knight = s.units.find(
    (u) =>
      u.owner !== 0 &&
      u.leader &&
      s.factions[u.owner - 1] === "knight" &&
      u.hp > 0,
  );
  const viking = s.units.find(
    (u) =>
      u.owner !== 0 &&
      u.leader &&
      s.factions[u.owner - 1] === "north" &&
      u.hp > 0,
  );
  s.campBattle.dialogue = [
    line(
      flayer,
      "Voilà le camp. Plusieurs des nôtres y sont retenus prisonniers.",
    ),
    line(
      witch ?? hero(s),
      "Restons groupés. Ne les laissons pas nous encercler.",
    ),
    line(viking ?? hero(s), "Nous sommes prêts. Ouvrons-leur un passage."),
    line(knight ?? hero(s), "Nous avançons ensemble. Préparez-vous."),
  ];
  forestScene(s, "c2-camp-arrival");
  return true;
}
export function campBuildingFor(u: Unit) {
  return terrain.buildings.find(
    (b) => u.x === b.entry.x && u.y === b.entry.y + 1,
  );
}
export function canPillage(s: Campaign, u: Unit) {
  const b = campBuildingFor(u);
  return (
    !!s.campBattle &&
    !!b &&
    !s.campBattle.burned.includes(b.id) &&
    (b.id !== "prison" || s.campBattle.prison !== "freed")
  );
}
export function requestPillage(s: Campaign, u: Unit) {
  requireOwnTurn(s, u);
  const c = s.campBattle!,
    b = campBuildingFor(u);
  if (!c || !b || c.burned.includes(b.id) || c.visit)
    throw Error("Aucun bâtiment à visiter ici");
  if (b.id === "prison") {
    if (c.stage === "cleared" && c.prison === "locked") {
      s.resistanceRoster ??= [];
      for (const [i, contact] of ecorcheurs.prisoners.entries()) {
        if (!s.resistanceRoster.some((u) => u.id === contact.id)) {
          const person = makeClassUnit(
            contact.id,
            1,
            1,
            i === 0 ? "north_warrior" : "swordsman",
            contact.name,
            u.x,
            u.y,
            "male",
          );
          person.campAlly = true;
          s.resistanceRoster.push(person);
        }
      }
      ensurePortraits(s);
      c.prison = "freed";
      c.stage = "complete";
      say(s, [
        line(
          u,
          "Nous avons les clés. La porte est ouverte, les prisonniers sont libres !",
        ),
        line(
          s.units.find(
            (t) => t.id === ecorcheurs.chief.id && (t.hp > 0 || t.campDowned),
          ),
          "Haldor ! Soren ! Vous êtes en vie !",
        ),
        line(
          s.resistanceRoster.find((u) => u.id === ecorcheurs.prisoners[0].id),
          "Rodéric ! On vous doit une fière chandelle.",
        ),
        line(
          s.resistanceRoster.find((u) => u.id === ecorcheurs.prisoners[1].id),
          "On pensait ne plus vous revoir. Merci de nous avoir sortis de là.",
        ),
        ...campRecoveryDialogue(s),
        line(
          s.units.find(
            (t) => t.id === ecorcheurs.chief.id && (t.hp > 0 || t.campDowned),
          ),
          "Rassemblez nos hommes. Nous quittons ce camp.",
        ),
      ]);
    } else if (c.prison === "burned")
      say(s, [
        line(
          u,
          "Trop tard… Le bâtiment a brûlé. Nous n’avons pas pu sauver les prisonniers.",
        ),
      ]);
    else
      say(s, [
        line(
          u,
          "La porte est bloquée. Il nous faut les clés… Je peux essayer de la défoncer.",
        ),
        line(
          hero(s),
          "Pas le temps, les soldats arrivent ! Il faut d’abord sécuriser le camp et trouver les clés.",
        ),
      ]);
    return;
  }
  const items: CampItem[] =
    b.id === "stores"
      ? (s.equipmentVersion
          ? [
              "sword",
              "axe",
              "lance",
              "druid_staff",
              "sorcerer_staff",
              "bandages",
              "torch",
            ]
          : ["sword", "axe", "lance", "bow", "bandages", "torch"]
        ).map((id) => ({
          id,
        }))
      : [];
  c.visit = { actor: u.id, building: b.id, items };
  say(s, [
    line(
      u,
      b.id === "stores"
        ? "Il y a du matériel à récupérer ici. Je prends ce que je peux porter ; le reste sera perdu dans l’incendie."
        : b.id === "provisions"
          ? "La caisse de l’intendance est ici. Récupérons cet argent avant de mettre le bâtiment hors d’usage."
          : "Mettons ce bâtiment hors d’usage avant que d’autres soldats n’en sortent.",
    ),
  ]);
}
function addItems(u: Unit, items: CampItem[]) {
  for (const item of items) {
    if (item.id === "bandages") u.potions++;
    else if (item.id === "torch") u.campTorch = true;
    else {
      if (u.equipment) {
        addGearItem(u, item);
        continue;
      }
      u.carriedWeapons ??= [];
      if (
        weaponCatalog[item.id]?.visual.includes("shield") &&
        !item.shieldBroken &&
        (u.shieldBroken || (item.shieldUses ?? 0) < (u.shieldUses ?? 0))
      ) {
        u.shieldBroken = false;
        u.shieldUses = item.shieldUses ?? 0;
      }
      if (u.carriedWeapons.includes(item.id)) {
        (u.spareWeapons ??= []).push({ id: item.id, uses: item.uses ?? 0 });
        continue;
      }
      u.carriedWeapons.push(item.id);
      u.campWeaponUses ??= {};
      u.campWeaponUses[item.id] = item.uses ?? 0;
      if (u.campUnarmed && compatibleWeapon(u, item.id)) {
        u.activeWeaponId = item.id;
        u.campUnarmed = false;
        syncWeapon(u);
      }
    }
  }
}
export function confirmCampLoot(
  s: Campaign,
  indices: number[],
  salvage = false,
) {
  const c = s.campBattle,
    queue = salvageQueue(s),
    pending = salvage ? queue[0] : c?.visit;
  if (!pending || s.scene) throw Error("Aucun butin disponible");
  const u = s.units.find((u) => u.id === pending.actor && u.hp > 0);
  if (!u || u.owner === 0) throw Error("Unité indisponible");
  if (!salvage) requireOwnTurn(s, u);
  const unique = new Set(indices);
  if (
    unique.size !== indices.length ||
    indices.some(
      (i) => !Number.isInteger(i) || i < 0 || i >= pending.items.length,
    ) ||
    indices.length > campSlots(u)
  )
    throw Error("Capacité de quatre objets dépassée");
  const chosen = indices.map((i) => pending.items[i]);
  for (const item of chosen) {
    if (item.id === "torch" && u.campTorch)
      throw Error("Torche déjà transportée");
  }
  addItems(u, chosen);
  if (salvage) {
    if (playerTrophyUnit(u)) {
      const equipment = chosen.filter((i) => isGearId(i.id));
      trophyEvent(s, "salvage", equipment.length, u.owner);
      trophyEvent(
        s,
        "worn-salvage",
        equipment.filter(
          (i) => i.uses !== undefined && equipmentCondition(i.uses) === "worn",
        ).length,
        u.owner,
      );
    }
    const enemy = s.units.find((u) => u.id === queue[0].enemy);
    if (enemy) {
      enemy.carriedWeapons = [];
      enemy.spareWeapons = [];
      if (enemy.equipment) {
        enemy.equipment.items = [];
        enemy.equipment.hands = [null, null];
      }
      enemy.potions = 0;
      enemy.campTorch = false;
    }
    queue.shift();
    return;
  }
  if (!c) throw Error("Bâtiment indisponible");
  const building = c.visit!.building;
  c.burned.push(building);
  if (building === "officers" && c.secondBrother === "inside")
    c.secondBrother = "dead";
  c.deferred = c.deferred.filter((e) => e.building !== building);
  if (building === "provisions") {
    const gold = s.inventory.find((i) => i.name === "Or");
    if (gold) gold.count += 300;
    else s.inventory.push({ name: "Or", count: 300 });
  }
  delete c.visit;
}
export function equipCampTorch(s: Campaign, u: Unit) {
  requireOwnTurn(s, u);
  if (!s.campBattle || !u.campTorch) throw Error("Aucune torche");
  u.campTorchEquipped = !u.campTorchEquipped;
}
export const campVision = (u: Unit) =>
  u.vision + (u.campTorch && u.campTorchEquipped ? 2 : 0);
export function campEncounter(s: Campaign) {
  const c = s.campBattle;
  if (!c || s.scene) return !!s.scene;
  if (campDownedEncounter(s)) return true;
  const arson = s.units.find(
    (u) => u.id === "c2-torch" && u.hp > 0 && u.campTorch,
  );
  const prison = terrain.buildings.find((b) => b.id === "prison")!;
  if (
    arson &&
    c.prison === "locked" &&
    arson.x === prison.entry.x &&
    arson.y === prison.entry.y + 1
  ) {
    c.prison = "burned";
    c.burned.push("prison");
    arson.campTorch = false;
    arson.campTorchEquipped = false;
    arson.enemyAI = { mode: "active" };
    say(s, [
      line(arson, "Voilà ce qui attend ceux qui défient le Royaume !"),
      line(hero(s), "La prison brûle… Nous sommes arrivés trop tard."),
    ]);
    return true;
  }
  if (
    c.stage === "battle" &&
    !s.units.some((u) => u.owner === 0 && u.hp > 0) &&
    !c.deferred.length &&
    ![2, 4, 6, 8].some(
      (r) => r > s.common.round && !c.burned.includes("main-barracks"),
    ) &&
    !(s.common.round < 4 && !c.burned.includes("second-barracks")) &&
    !(c.secondBrother === "inside" && !c.burned.includes("officers"))
  ) {
    c.stage = "cleared";
    say(s, [
      line(
        hero(s),
        c.prison === "locked"
          ? "Le camp est sécurisé. Nous avons trouvé les clés : rejoignons la prison."
          : "Le camp est sécurisé, mais les prisonniers ont péri dans l’incendie.",
      ),
    ]);
    if (c.prison === "burned") {
      c.dialogue.push(...campRecoveryDialogue(s));
      c.stage = "complete";
    }
    return true;
  }
  if (c.stage === "complete") {
    s.phase = "summary";
    recoverCampAllies(s);
  }
  return false;
}
export function campArsonistPlan(s: Campaign, u: Unit) {
  if (!s.campBattle || s.campBattle.prison !== "locked")
    return { x: u.x, y: u.y };
  const prison = terrain.buildings.find((b) => b.id === "prison")!,
    goal = key(prison.entry.x, prison.entry.y + 1);
  const occupant = (k: number) =>
    s.units.find((t) => t.hp > 0 && t.id !== u.id && key(t.x, t.y) === k);
  const route =
    gridPath(W, H, key(u.x, u.y), goal, (k) =>
      map[k].walk && (!occupant(k) || k === goal) ? map[k].cost : null,
    ) ??
    gridPath(W, H, key(u.x, u.y), goal, (k) =>
      !map[k].walk ? null : map[k].cost + (occupant(k) ? 100 : 0),
    );
  if (!route) return { x: u.x, y: u.y };
  let spent = 0,
    at = route.steps[0];
  for (const k of route.steps.slice(1)) {
    if (occupant(k)) break;
    spent += map[k].cost;
    if (spent > u.move) break;
    at = k;
  }
  const ghost = { ...u, x: map[at].x, y: map[at].y };
  const blocker = route.steps
    .slice(route.steps.indexOf(at) + 1)
    .map(occupant)
    .find((t) => !!t);
  const targets = s.units.filter(
    (t) => t.hp > 0 && t.owner !== 0 && canAttack(ghost, t),
  );
  const target =
    blocker && canAttack(ghost, blocker)
      ? blocker
      : targets.sort(
          (a, b) =>
            Math.abs(a.x - prison.entry.x) +
            Math.abs(a.y - prison.entry.y) -
            Math.abs(b.x - prison.entry.x) -
            Math.abs(b.y - prison.entry.y),
        )[0];
  return {
    x: ghost.x,
    y: ghost.y,
    target: target?.id,
  };
}
registerEnemyMission("camp-arsonist", campArsonistPlan);
/** A lethal hit incapacitates Rodéric; no invulnerability or further counterattack. */
export function markCampDowned(s: Campaign, u: Unit) {
  if (s.campBattle && u.campAlly && u.id === ecorcheurs.chief.id && u.hp <= 0) {
    u.campDowned = true;
    const visitor = s.chapter2?.visitors.find((v) => v.id === u.id);
    if (visitor && visitor !== u) {
      visitor.hp = 0;
      visitor.campDowned = true;
    }
    s.campBattle.downedAnnounced = false;
  }
}
export function campDownedEncounter(s: Campaign) {
  const c = s.campBattle;
  if (!c || s.phase !== "battle" || s.scene || c.downedAnnounced) return false;
  const u = s.units.find((u) => u.campDowned);
  if (!u) return false;
  c.downedAnnounced = true;
  say(s, [
    line(hero(s), "Rodéric !"),
    {
      ...line(u, "Argh… Je suis touché… Continuez la mission sans moi."),
      allowDowned: true,
    },
    line(
      s.units.find((t) => t.id === "story-witch" && t.hp > 0) ?? hero(s),
      "Sa blessure est trop grave pour le remettre debout ici. Terminons le combat, puis nous le ramènerons avec nous.",
    ),
  ]);
  return true;
}
function campRecoveryDialogue(s: Campaign) {
  const chief = s.units.find((u) => u.campDowned);
  return chief
    ? [
        line(hero(s), "Rodéric ! Il respire encore. Aidons-le à se relever."),
        line(
          chief,
          "Je suis encore là… Mais il faudra me soutenir pour quitter ce camp.",
        ),
      ]
    : [];
}
/** Recovery happens outside battle, never by healing or reloading the current round. */
export function recoverCampAllies(s: Campaign) {
  if (s.phase === "battle") return false;
  let recovered = false;
  for (const u of s.units.filter((u) => u.campDowned)) {
    if (
      s.units.some(
        (t) => t.id !== u.id && t.hp > 0 && t.x === u.x && t.y === u.y,
      )
    ) {
      const c = free(s, u.x, u.y);
      if (!c) continue;
      u.x = c.x;
      u.y = c.y;
    }
    u.hp = u.maxHp;
    delete u.campDowned;
    const visitor = s.chapter2?.visitors.find((v) => v.id === u.id);
    if (visitor && visitor !== u) {
      visitor.hp = u.hp;
      visitor.x = u.x;
      visitor.y = u.y;
      delete visitor.campDowned;
    }
    recovered = true;
  }
  return recovered;
}
/** Compatibility alias for chapter-II saves and existing callers. */
export const campBreakChance = equipmentBreakChance;
export function salvageQueue(s: Campaign) {
  return s.campBattle?.salvage ?? (s.equipmentSalvage ??= []);
}
export function rollCampSalvage(s: Campaign, a: Unit, b: Unit) {
  if (
    !equipmentRulesEnabled(s) ||
    a.owner === 0 ||
    a.campAlly ||
    b.owner !== 0 ||
    !campInventory(b).length
  )
    return;
  // A corpse is rolled once, even when an animation or network event is replayed.
  if (b.equipmentSalvageRolled) return;
  b.equipmentSalvageRolled = true;
  if (randomEquipmentPercent(s) < equipmentSalvageChance(a.agility))
    salvageQueue(s).push({
      actor: a.id,
      enemy: b.id,
      items: campInventory(b).filter((i) => !i.broken),
    });
}

export function validateCampBattle(s: Campaign) {
  const c = s.campBattle;
  if (!c) {
    if (s.mapId === "camp-battle") throw Error("Bataille du camp absente");
    return;
  }
  const ids = new Set(terrain.buildings.map((b) => b.id));
  const validItems = (items: CampItem[]) =>
    Array.isArray(items) &&
    items.length <= 10 &&
    items.every(
      (i) =>
        i &&
        typeof i.id === "string" &&
        (isGearId(i.id) || ["bandages", "torch"].includes(i.id)) &&
        (i.broken === undefined || typeof i.broken === "boolean") &&
        (i.shieldUses === undefined ||
          (Number.isInteger(i.shieldUses) &&
            i.shieldUses >= 0 &&
            i.shieldUses <= 71)) &&
        (i.shieldBroken === undefined || typeof i.shieldBroken === "boolean") &&
        (i.uses === undefined ||
          (Number.isInteger(i.uses) && i.uses >= 0 && i.uses <= 71)),
    );
  if (
    s.mapId !== "camp-battle" ||
    s.chapter2?.stage !== "awaiting-battle" ||
    !["battle", "cleared", "complete"].includes(c.stage) ||
    !Number.isInteger(c.roundStarted) ||
    c.roundStarted < 0 ||
    (c.roundStarted === 0 && !["arrival", "pan"].includes(c.intro ?? "")) ||
    (c.intro !== undefined &&
      !["arrival", "pan", "officer", "return", "done"].includes(c.intro)) ||
    c.roundStarted > s.common.round ||
    c.equipmentTrial !== true ||
    (c.downedAnnounced !== undefined &&
      typeof c.downedAnnounced !== "boolean") ||
    !["locked", "burned", "freed"].includes(c.prison) ||
    !["inside", "outside", "dead"].includes(c.secondBrother) ||
    !Array.isArray(c.burned) ||
    c.burned.some((id) => !ids.has(id)) ||
    new Set(c.burned).size !== c.burned.length ||
    !Array.isArray(c.spawned) ||
    c.spawned.some((id) => typeof id !== "string" || !id.startsWith("c2-")) ||
    new Set(c.spawned).size !== c.spawned.length ||
    !Array.isArray(c.deferred) ||
    c.deferred.some(
      (e) =>
        !e ||
        !ids.has(e.building) ||
        !["swordsman", "spearman", "crossbowman", "man_at_arms"].includes(
          e.cls,
        ) ||
        !Number.isInteger(e.round) ||
        e.round < 1 ||
        e.round > c.roundStarted ||
        typeof e.id !== "string",
    ) ||
    !Array.isArray(c.dialogue) ||
    c.dialogue.some(
      (l) =>
        !l ||
        typeof l.text !== "string" ||
        l.text.length > 2000 ||
        (l.allowDowned !== undefined && typeof l.allowDowned !== "boolean") ||
        !["unknown", "captain"].includes(l.speaker),
    ) ||
    !Array.isArray(c.salvage) ||
    c.salvage.some(
      (p) =>
        !p ||
        !validItems(p.items) ||
        ![...s.units, ...(s.armyReserve ?? [])].some(
          (u) => u.id === p.actor && u.owner !== 0,
        ) ||
        !s.units.some((u) => u.id === p.enemy && u.owner === 0 && u.hp <= 0),
    ) ||
    (c.visit &&
      (!ids.has(c.visit.building) ||
        !validItems(c.visit.items) ||
        ![...s.units, ...(s.armyReserve ?? [])].some(
          (u) => u.id === c.visit!.actor && u.hp > 0 && u.owner !== 0,
        ))) ||
    (c.officerExit &&
      (!s.units.some((u) => u.id === c.officerExit!.id) ||
        !Number.isInteger(c.officerExit.x) ||
        !Number.isInteger(c.officerExit.y) ||
        !map[key(c.officerExit.x, c.officerExit.y)]?.walk))
  )
    throw Error("Progression de la bataille du camp invalide");
  for (const u of s.units) {
    if (
      (u.campDowned !== undefined &&
        (typeof u.campDowned !== "boolean" ||
          (u.campDowned &&
            (u.id !== ecorcheurs.chief.id || !u.campAlly || u.hp !== 0)))) ||
      (u.campAlly !== undefined && typeof u.campAlly !== "boolean") ||
      (u.campTorch !== undefined && typeof u.campTorch !== "boolean") ||
      (u.campTorchEquipped !== undefined &&
        typeof u.campTorchEquipped !== "boolean") ||
      (u.campUnarmed !== undefined && typeof u.campUnarmed !== "boolean") ||
      (u.campWeaponUses &&
        Object.entries(u.campWeaponUses).some(
          ([id, n]) =>
            !weaponCatalog[id] || !Number.isInteger(n) || n < 0 || n > 71,
        ))
    )
      throw Error("Équipement du camp invalide");
  }
}

/** Atomic inventory exchange: rejected selections never discard the actor's equipment. */
export function exchangeCampLoot(
  s: Campaign,
  indices: number[],
  discarded: number[],
  salvage = false,
) {
  const draft = structuredClone(s);
  const pending = salvage ? salvageQueue(draft)[0] : draft.campBattle?.visit;
  if (!pending) throw Error("Aucun butin disponible");
  const u = draft.units.find((u) => u.id === pending.actor && u.hp > 0);
  if (!u || u.owner === 0) throw Error("Unité indisponible");
  const original = campInventory(u);
  if (
    new Set(discarded).size !== discarded.length ||
    discarded.some((i) => !Number.isInteger(i) || i < 0 || i >= original.length)
  )
    throw Error("Échange invalide");
  migrateGear(u);
  const gearCount = u.equipment!.items.length;
  const keys = new Set(
    discarded
      .filter((i) => i < gearCount)
      .map((i) => u.equipment!.items[i].key),
  );
  u.equipment!.items = u.equipment!.items.filter((i) => !keys.has(i.key));
  u.equipment!.hands = u.equipment!.hands.map((k) =>
    k && keys.has(k) ? null : k,
  ) as [string | null, string | null];
  const potions = u.potions;
  u.potions -= discarded.filter(
    (i) => i >= gearCount && i < gearCount + potions,
  ).length;
  if (discarded.includes(gearCount + potions) && u.campTorch) {
    u.campTorch = false;
    u.campTorchEquipped = false;
  }
  syncGear(u);
  confirmCampLoot(draft, indices, salvage);
  Object.assign(s, draft);
}
