import { unitPortrait } from "../src/game/portraits";
import { randomPercent } from "../src/game/rng";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
import { createChapterTwoReview } from "../src/game/chapter-two-review";
import { dialogueCast } from "../src/ui/dialogue-presentation";
import { militaryCamp } from "../src/data/kingdom-camp-military";
const scene = (s: E.Campaign, coop = false) => {
  for (let n = 0; s.chapter1?.pending; n++) {
    assert.ok(n < 100);
    if (coop) {
      const p = s.chapter1!.pending!;
      E.advanceChapterLine(s, 1, { id: p.id, page: p.page });
      assert.ok(s.scene);
      E.advanceChapterLine(s, 2, { id: p.id, page: p.page });
    } else E.advanceChapterLine(s);
  }
};
function setup() {
  const s = createChapterTwoReview("travelers");
  for (let n = 0; s.chapter2?.stage !== "awaiting-battle"; n++) {
    assert.ok(n < 40);
    if (s.chapter1?.pending) scene(s);
    else E.beginChapterTwo(s);
  }
  assert.equal(E.beginCampBattle(s), true);
  return s;
}
function round(s: E.Campaign, n: number) {
  scene(s);
  for (const u of s.units)
    if (u.owner === 0 && u.hp > 0) {
      const c = E.map.find(
        (c) =>
          c.walk &&
          c.y >= 7 &&
          c.y <= 10 &&
          !s.units.some((t) => t.hp > 0 && t.x === c.x && t.y === c.y),
      )!;
      u.x = c.x;
      u.y = c.y;
    }
  s.common.round = n;
  s.common.index = 0;
  E.beginCampRound(s);
}
function visit(s: E.Campaign, id: string) {
  scene(s);
  const u = s.units.find((u) => u.owner === 1 && u.leader)!,
    b = militaryCamp().buildings.find((b) => b.id === id)!;
  for (const t of s.units)
    if (t.hp > 0 && t.x === b.entry.x && t.y === b.entry.y + 1) {
      t.x = 9;
      t.y = 15;
    }
  u.x = b.entry.x;
  u.y = b.entry.y + 1;
  s.active = 1;
  s.common.index = s.common.queue.indexOf(u.id);
  E.requestPillage(s, u);
  const downed = s.units.find((u) => u.campDowned);
  if (s.campBattle!.stage === "complete" && downed) {
    const ending = E.chapterLines(s, "c2-camp");
    assert.ok(
      ending.some(
        (l) =>
          l.unitId === downed.id &&
          l.allowDowned &&
          l.text.includes("Je suis encore là"),
      ),
    );
    assert.equal(downed.hp, 0);
  }
  scene(s);
  return u;
}
test("camp : round 1 avant toute activation, deux lecteurs, reprise sans répétition", () => {
  let s = setup();
  assert.equal(s.common.index, 0);
  assert.deepEqual(s.campBattle!.spawned, []);
  assert.equal(s.scene, "chapter1:c2-camp-arrival");
  const opening = E.chapterLines(s, "c2-camp-arrival");
  for (const faction of ["north", "knight"]) {
    const chief = s.units.find(
      (u) =>
        u.leader &&
        u.owner !== 0 &&
        s.factions[u.owner - 1] === faction &&
        !u.campAlly,
    )!;
    assert.ok(opening.some((l) => l.unitId === chief.id));
  }
  const cast = dialogueCast(s, opening, opening.length - 1);
  for (const u of s.units.filter(
    (u) => u.leader && !u.campAlly && u.owner !== 0,
  )) {
    assert.equal(
      cast.find((p) => p.key === (u.portraitIdentity ?? u.id))?.side,
      "left",
    );
  }
  assert.equal(cast.find((p) => p.name === "Rodéric")?.side, "right");
  s = E.decode(E.encode(s));
  scene(s, true);
  const ids = [...s.campBattle!.spawned];
  assert.deepEqual(ids, ["c2-officer-a", "c2-small-1"]);
  assert.equal(s.campBattle!.intro, "done");
  assert.equal(s.scene, null);
  E.beginCampRound(s);
  assert.deepEqual(s.campBattle!.spawned, ids);
  assert.equal(s.common.index, 0);
  assert.equal(E.beginCampBattle(s), false);
});
test("camp : calendrier aux débuts des rounds 2,4,6,8 et cadet au round 7", () => {
  const s = setup();
  for (let n = 2; n <= 9; n++) round(s, n);
  assert.deepEqual(
    s.campBattle!.spawned.filter((id) => id.startsWith("c2-main")),
    ["c2-main-2", "c2-main-4", "c2-main-6", "c2-main-8"],
  );
  assert.deepEqual(
    s.campBattle!.spawned.filter((id) => id.startsWith("c2-small")),
    ["c2-small-1", "c2-small-3", "c2-small-4"],
  );
  assert.ok(s.campBattle!.spawned.includes("c2-torch"));
  assert.ok(s.campBattle!.spawned.includes("c2-officer-b"));
});
test("camp : advance déclenche le prochain round avant le premier acteur", () => {
  const s = setup();
  scene(s);
  const old = s.common.round;
  const guard = s.units.find((u) => u.id === "c2-small-1")!;
  guard.x = 10;
  guard.y = 11;
  s.common.index = s.common.queue.length - 1;
  E.advance(s);
  assert.equal(s.common.round, old + 1);
  assert.equal(s.common.index, 0);
  assert.ok(s.campBattle!.spawned.includes("c2-torch"));
  assert.equal(s.scene, "chapter1:c2-camp");
});
test("camp : incendie avant round 7 annule le cadet, caserne détruite annule les renforts", () => {
  const s = setup();
  visit(s, "officers");
  E.confirmCampLoot(s, []);
  visit(s, "main-barracks");
  E.confirmCampLoot(s, []);
  for (let n = 2; n <= 8; n++) round(s, n);
  assert.equal(s.campBattle!.secondBrother, "dead");
  assert.ok(!s.campBattle!.spawned.includes("c2-officer-b"));
  assert.ok(!s.campBattle!.spawned.some((id) => id.startsWith("c2-main")));
});
test("camp : porte bloquée diffère une sortie, sans téléportation ni doublon", () => {
  const s = setup();
  scene(s);
  const u = s.units.find((u) => u.owner === 1)!;
  u.x = 12;
  u.y = 20;
  s.common.round = 2;
  E.beginCampRound(s);
  assert.ok(s.campBattle!.deferred.some((e) => e.id === "c2-torch"));
  assert.ok(!s.units.some((u) => u.id === "c2-torch"));
  u.x = 9;
  u.y = 22;
  round(s, 3);
  assert.equal(s.units.filter((u) => u.id === "c2-torch").length, 1);
});
test("camp : six objets, quatre places, confirmation atomique et argent une seule fois", () => {
  const s = setup(),
    u = visit(s, "stores");
  u.carriedWeapons = ["axe_shield"];
  u.potions = 1;
  const before = E.encode(s);
  assert.throws(() => E.confirmCampLoot(s, [0, 1, 2, 3]));
  assert.equal(E.encode(s), before);
  E.confirmCampLoot(s, [0, 5]);
  assert.equal(E.campInventory(u).length, 4);
  assert.equal(u.campTorch, true);
  assert.equal(s.campBattle!.burned.includes("stores"), true);
  assert.throws(() => E.confirmCampLoot(s, [0]));
  visit(s, "provisions");
  E.confirmCampLoot(s, []);
  assert.equal(s.inventory.find((i) => i.name === "Or")!.count, 300);
  assert.throws(() => E.requestPillage(s, u));
});
test("camp : prison fermée avant nettoyage puis libération, sans inventer les recrues", () => {
  const s = setup();
  const u = visit(s, "prison");
  assert.equal(s.campBattle!.prison, "locked");
  assert.equal(s.campBattle!.visit, undefined);
  const count = s.units.length;
  s.campBattle!.stage = "cleared";
  E.requestPillage(s, u);
  scene(s);
  assert.equal(s.campBattle!.prison, "freed");
  assert.equal(s.phase, "summary");
  assert.equal(s.units.length, count);
});
test("camp : torche trois déplacements vers la prison, brûle et supprime la possibilité de libération", () => {
  const s = setup();
  round(s, 2);
  scene(s);
  const u = s.units.find((u) => u.id === "c2-torch")!;
  let turns = 0;
  for (; s.campBattle!.prison === "locked" && turns < 8; turns++) {
    const p = E.ai(s, u);
    E.move(s, u, p.x, p.y);
    E.campEncounter(s);
  }
  assert.ok(turns >= 2 && turns <= 4, `${turns} activations`);
  assert.equal(s.campBattle!.prison, "burned");
  assert.ok(s.campBattle!.burned.includes("prison"));
  scene(s);
  const reloaded = E.decode(E.encode(s));
  assert.equal(reloaded.campBattle!.prison, "burned");
});
test("camp : équiper une torche augmente la vision, persiste et garde l’arme", () => {
  const s = setup();
  scene(s);
  const u = s.units.find((u) => u.owner === 1)!;
  s.common.index = s.common.queue.indexOf(u.id);
  s.active = 1;
  u.campTorch = true;
  const weapon = u.activeWeaponId;
  E.equipCampTorch(s, u);
  assert.equal(E.campVision(u), u.vision + 2);
  assert.equal(u.activeWeaponId, weapon);
  assert.equal(
    E.decode(E.encode(s)).units.find((t) => t.id === u.id)!.campTorchEquipped,
    true,
  );
  E.equipCampTorch(s, u);
  assert.equal(E.campVision(u), u.vision);
});
test("camp : casse exponentielle, utilisation réelle, sauvegarde et application à toute l’aventure", () => {
  assert.ok(E.campBreakChance(0) < 1);
  assert.ok(E.campBreakChance(30) > E.campBreakChance(20));
  assert.equal(E.campBreakChance(70), 100);
  const s = setup();
  scene(s);
  const a = s.units.find((u) => u.owner === 1 && u.classId === "raider")!,
    b = s.units.find((u) => u.owner === 0)!;
  for (const t of s.units)
    if (t.id !== a.id && t.id !== b.id && t.x === 10 && t.y === 9) {
      t.x = 11;
      t.y = 9;
    }
  a.x = 9;
  a.y = 9;
  b.x = 10;
  b.y = 9;
  a.carriedWeapons = [a.activeWeaponId!];
  a.campWeaponUses = { [a.activeWeaponId!]: 70 };
  b.hp = b.maxHp = 100;
  const r = E.resolve(s, a, b);
  assert.equal(r.strikes.filter((t) => t.attacker === a.id).length, 1);
  for (const hit of r.strikes) E.applyStrike(s, hit);
  assert.equal(a.campUnarmed, true);
  assert.equal(E.offensiveReady(a), false);
  const count = s.history.length;
  E.applyStrike(s, r.strikes[0]);
  assert.equal(s.history.length, count);
  assert.equal(
    E.decode(E.encode(s)).units.find((u) => u.id === a.id)!.campUnarmed,
    true,
  );
  const old = E.createCampaign(["north", "knight"]);
  const x = old.units.find((u) => u.owner === 1)!,
    y = old.units.find((u) => u.owner === 0)!;
  x.x = 10;
  x.y = 10;
  y.x = 11;
  y.y = 10;
  assert.ok(E.resolve(old, x, y).strikes.every((t) => !!t.campWear));
});
test("camp : butin tiré une fois sur inventaire réel, usure conservée et sac limité", () => {
  const s = setup();
  scene(s);
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  b.carriedWeapons = ["sword"];
  b.potions = 0;
  b.campWeaponUses = { sword: 19 };
  b.campTorch = true;
  a.agility = 100;
  s.equipmentSeed = 0;
  E.rollCampSalvage(s, a, b);
  assert.equal(s.campBattle!.salvage.length, 0);
  for (let seed = 1; seed < 10000; seed++) {
    s.equipmentSeed = seed;
    delete b.equipmentSalvageRolled;
    E.rollCampSalvage(s, a, b);
    if (s.campBattle!.salvage.length) break;
  }
  assert.equal(s.campBattle!.salvage.length, 1);
  const loot = s.campBattle!.salvage[0];
  assert.deepEqual(loot.items, [{ id: "sword", uses: 19 }, { id: "torch" }]);
  a.carriedWeapons = [];
  a.potions = 0;
  E.confirmCampLoot(s, [0, 1], true);
  assert.equal(a.campWeaponUses!.sword, 19);
  assert.equal(a.campTorch, true);
  assert.deepEqual(b.carriedWeapons, []);
  assert.equal(s.campBattle!.salvage.length, 0);
});
test("camp : sauvegarde malformée refusée", () => {
  const s = setup();
  scene(s);
  s.campBattle!.burned = ["inconnu"];
  assert.throws(() => E.decode(E.encode(s)));
});

test("camp : mort réelle offre le butin une seule fois, pas lors d’une application répétée", () => {
  const s = setup();
  scene(s);
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  b.potions = 1;
  b.carriedWeapons = ["sword"];
  let seed = 1;
  for (; seed < 10000; seed++) {
    const copy = { seed };
    if (randomPercent(copy) < 5) break;
  }
  s.equipmentSeed = seed;
  const strike: E.Strike = {
    attacker: a.id,
    defender: b.id,
    hpAfter: 0,
    damage: b.hp,
    hit: true,
    critical: false,
    blocked: false,
  };
  E.applyStrike(s, strike);
  assert.equal(b.hp, 0);
  assert.equal(s.campBattle!.salvage.length, 1);
  E.applyStrike(s, strike);
  assert.equal(s.campBattle!.salvage.length, 1);
});

test("camp : arrivée et échange allié avant la caméra, sortie puis repli après le clic final", () => {
  const s = setup(),
    c = s.campBattle!;
  const finishOne = () => {
    const id = s.chapter1!.pending!.id;
    for (let i = 0; i < 30 && s.chapter1?.pending?.id === id; i++)
      E.advanceChapterLine(s);
  };
  assert.equal(c.intro, "arrival");
  assert.equal(c.roundStarted, 0);
  assert.ok(!s.units.some((u) => u.id === "c2-officer-a"));
  finishOne();
  assert.equal(c.intro, "pan");
  assert.ok(!s.units.some((u) => u.id === "c2-officer-a"));
  const loaded = E.decode(E.encode(s));
  assert.equal(loaded.chapter1?.pending?.id, "c2-camp-pan");
  finishOne();
  assert.equal(c.intro, "officer");
  const elder = s.units.find((u) => u.id === "c2-officer-a")!;
  assert.deepEqual([elder.x, elder.y], [14, 4]);
  assert.equal(unitPortrait(s, elder), "assets/portraits/B01.png");
  E.advanceChapterLine(s);
  assert.equal(s.chapter1!.pending!.page, 1);
  assert.deepEqual([elder.x, elder.y], [14, 4]);
  assert.ok(
    E.chapterLines(s, "c2-camp-officer")[1].text.includes("enfile mon armure"),
  );
  finishOne();
  assert.equal(c.intro, "return");
  assert.deepEqual([elder.x, elder.y], [14, 4]);
  const expected = { ...c.officerExit! };
  finishOne();
  assert.equal(c.intro, "done");
  assert.deepEqual([elder.x, elder.y], [expected.x, expected.y]);
  assert.equal(s.common.index, 0);
});
test("camp : sans brume, alliés autonomes distincts, commandes et succession interdites", () => {
  const s = setup();
  scene(s);
  E.visibility(s);
  assert.equal(s.players[0].visible.length, 480);
  assert.equal(s.players[1].visible.length, 480);
  const allies = s.units.filter((u) => u.campAlly);
  assert.equal(allies.length, 3);
  for (const u of allies) {
    assert.ok(E.isAutomaticUnit(u));
    assert.notEqual(E.colorForUnit(s.teamColors, u), s.teamColors!.player1);
    assert.notEqual(E.colorForUnit(s.teamColors, u), s.teamColors!.player2);
    s.active = u.owner as 1 | 2;
    s.common.index = s.common.queue.indexOf(u.id);
    assert.throws(() => E.requireOwnTurn(s, u));
    const plan = E.ai(s, u);
    if (plan.target)
      assert.equal(s.units.find((t) => t.id === plan.target)!.owner, 0);
  }
  const u = allies[0];
  s.teamColors = { player1: "green", player2: "purple", enemies: "pink" };
  assert.equal(E.colorForUnit(s.teamColors, u), "orange");
  for (const human of s.units.filter((t) => t.owner === u.owner && !t.campAlly))
    human.hp = 0;
  assert.ok(!E.leadershipVacancies(s).includes(u.owner as 1 | 2));
  E.checkEnd(s);
  assert.equal(s.phase, "defeat");
});
test("camp : ancien essai chargé sans rejouer l’arrivée et sans changer les cases", () => {
  const s = setup();
  scene(s);
  delete s.campBattle!.intro;
  for (const u of s.units) delete u.campAlly;
  const positions = s.units.map((u) => [u.id, u.x, u.y, u.hp]);
  const loaded = E.decode(E.encode(s));
  assert.equal(loaded.campBattle!.intro, "done");
  assert.equal(loaded.scene, null);
  assert.deepEqual(
    loaded.units.map((u) => [u.id, u.x, u.y, u.hp]),
    positions,
  );
  assert.equal(loaded.units.filter((u) => u.campAlly).length, 3);
});

test("Rodéric hors combat, deux prisonniers nommés distincts des recrues et des escortes", () => {
  const s = setup();
  scene(s);
  const chief = s.units.find((u) => u.id === "c2-flayer-0")!;
  assert.equal(chief.name, "Rodéric");
  assert.ok(chief.campAlly);
  assert.ok(!s.units.some((u) => ["Haldor", "Soren"].includes(u.name)));
  const enemy = s.units.find((u) => u.owner === 0)!;
  for (const t of s.units)
    if (
      t.id !== chief.id &&
      t.id !== enemy.id &&
      t.y === 9 &&
      [9, 10].includes(t.x)
    ) {
      const c = E.map.find(
        (c) =>
          c.walk &&
          c.y === 11 &&
          !s.units.some((u) => u.hp > 0 && u.x === c.x && u.y === c.y),
      )!;
      t.x = c.x;
      t.y = c.y;
    }
  enemy.x = 9;
  enemy.y = 9;
  chief.x = 10;
  chief.y = 9;
  enemy.strength = 1000;
  enemy.accuracy = 1000;
  chief.hp = 1;
  const battle = E.resolve(s, enemy, chief);
  assert.ok(
    battle.strikes.some((t) => t.defender === chief.id && t.hpAfter === 0),
  );
  assert.ok(!battle.strikes.some((t) => t.attacker === chief.id));
  for (const hit of battle.strikes) E.applyStrike(s, hit);
  assert.equal(chief.hp, 0);
  assert.equal(chief.campDowned, true);
  assert.ok(!E.initiativeOrder(s.units).includes(chief.id));
  assert.equal(E.canAttack(enemy, chief), false);
  const healer = s.units.find((u) => u.id === "story-witch")!;
  assert.equal(E.canHealTarget(s, healer, chief), false);
  assert.equal(E.canUseBandage(s, healer, chief), false);
  assert.throws(() => E.move(s, chief, chief.x, chief.y));
  assert.equal(E.recoverCampAllies(s), false);
  assert.equal(E.campDownedEncounter(s), true);
  assert.equal(E.chapterLines(s, "c2-camp")[0].text, "Rodéric !");
  assert.notEqual(E.chapterLines(s, "c2-camp")[0].unitId, chief.id);
  assert.match(
    E.chapterLines(s, "c2-camp")[1].text,
    /Continuez la mission sans moi/,
  );
  assert.ok(
    E.chapterLines(s, "c2-camp").some(
      (l) => l.unitId === chief.id && l.allowDowned,
    ),
  );
  const loaded = E.decode(E.encode(s));
  assert.equal(loaded.units.find((u) => u.id === chief.id)!.campDowned, true);
  assert.equal(loaded.units.find((u) => u.id === chief.id)!.hp, 0);
  scene(s);
  assert.equal(E.campDownedEncounter(s), false);
  assert.equal(loaded.units.find((u) => u.id === chief.id)!.name, "Rodéric");
  s.campBattle!.stage = "cleared";
  const actor = visit(s, "prison");
  // visit() finishes the dialogue, so verify the saved outcome and roster, not new recruits.
  assert.equal(s.campBattle!.prison, "freed");
  assert.ok(!s.units.some((u) => ["Haldor", "Soren"].includes(u.name)));
  assert.ok(actor.hp > 0);
  assert.equal(s.phase, "summary");
  assert.equal(chief.campDowned, undefined);
  assert.equal(chief.hp, chief.maxHp);
  assert.ok(E.initiativeOrder(s.units).includes(chief.id));
});
test("porteur de torche : contourne un barrage et attaque celui qui occupe la porte", () => {
  const s = setup();
  round(s, 2);
  scene(s);
  const arson = s.units.find((u) => u.id === "c2-torch")!,
    human = s.units.find((u) => u.owner === 1 && u.leader)!;
  for (const u of s.units)
    if (
      u.id !== arson.id &&
      u.id !== human.id &&
      ((u.x === 5 && u.y === 18) || (u.x === 5 && u.y === 19))
    ) {
      u.x = E.map.find(
        (c) =>
          c.walk &&
          !s.units.some((t) => t.hp > 0 && t.x === c.x && t.y === c.y),
      )!.x;
    }
  arson.x = 5;
  arson.y = 19;
  human.x = 5;
  human.y = 18;
  const plan = E.ai(s, arson);
  assert.deepEqual([plan.x, plan.y], [5, 19]);
  assert.equal(plan.target, human.id);
  assert.equal(s.campBattle!.prison, "locked");
  human.x = 9;
  human.y = 20;
  arson.x = 12;
  arson.y = 20;
  let n = 0;
  for (; n < 8 && s.campBattle!.prison === "locked"; n++) {
    const p = E.ai(s, arson);
    assert.ok(E.path(s, arson, p.x, p.y));
    E.move(s, arson, p.x, p.y);
    E.campEncounter(s);
  }
  assert.equal(s.campBattle!.prison, "burned");
  assert.ok(n <= 6);
});

test("Rodéric : convalescence au bilan, case occupée et autres alliés non ressuscités", () => {
  const s = setup();
  scene(s);
  const chief = s.units.find((u) => u.id === "c2-flayer-0")!,
    escort = s.units.find((u) => u.id === "c2-flayer-1")!,
    hero = s.units.find((u) => u.id === "p1a")!;
  const possessions = structuredClone(chief.carriedWeapons),
    level = chief.level;
  chief.hp = 0;
  E.markCampDowned(s, chief);
  escort.hp = 0;
  hero.x = chief.x;
  hero.y = chief.y;
  let loaded = E.decode(E.encode(s));
  const wounded = loaded.units.find((u) => u.id === chief.id)!;
  assert.equal(wounded.campDowned, true);
  assert.equal(E.recoverCampAllies(loaded), false);
  loaded.phase = "summary";
  assert.equal(E.recoverCampAllies(loaded), true);
  assert.equal(wounded.hp, wounded.maxHp);
  assert.equal(wounded.campDowned, undefined);
  assert.equal(wounded.level, level);
  assert.deepEqual(wounded.carriedWeapons, possessions);
  assert.equal(loaded.units.find((u) => u.id === escort.id)!.hp, 0);
  const standing = loaded.units.find((u) => u.id === hero.id)!;
  assert.ok(wounded.x !== standing.x || wounded.y !== standing.y);
  loaded = E.decode(E.encode(loaded));
  assert.equal(loaded.units.find((u) => u.id === chief.id)!.hp, wounded.maxHp);
});

test("blessure : dialogue avant le changement de round, activation consommée une seule fois", () => {
  const s = setup();
  scene(s);
  const chief = s.units.find((u) => u.id === "c2-flayer-0")!;
  chief.hp = 0;
  E.markCampDowned(s, chief);
  s.common.index = s.common.queue.length - 1;
  const index = s.common.index,
    round = s.common.round,
    serial = s.activationSerial;
  E.advance(s);
  assert.equal(s.scene, "chapter1:c2-camp");
  assert.equal(s.common.index, index);
  assert.equal(s.common.round, round);
  assert.equal(s.activationSerial, serial);
  scene(s);
  delete s.encounterContinuation;
  E.advance(s);
  assert.equal(s.common.round, round + 1);
  assert.equal(s.common.index, 0);
  assert.equal(s.campBattle!.downedAnnounced, true);
});

test("porteur de torche : garde son avance vers la prison et frappe un adversaire sur le passage", () => {
  const s = setup();
  round(s, 2);
  scene(s);
  const arson = s.units.find((u) => u.id === "c2-torch")!;
  const hero = s.units.find((u) => u.id === "p1a")!;
  for (const u of s.units)
    if (u.id !== arson.id) {
      u.x = 18;
      u.y = 22;
    }
  arson.x = 12;
  arson.y = 20;
  const initial = E.ai(s, arson);
  const next = E.map.find(
    (c) =>
      c.walk &&
      E.distance(c, initial) === 1 &&
      !(c.x === arson.x && c.y === arson.y),
  );
  assert.ok(next);
  hero.x = next.x;
  hero.y = next.y;
  const plan = E.ai(s, arson);
  const final = { ...arson, x: plan.x, y: plan.y };
  assert.ok(E.canAttack(final, hero));
  assert.equal(plan.target, hero.id);
  assert.ok(
    E.distance(final, { x: 5, y: 18 }) < E.distance(arson, { x: 5, y: 18 }),
  );
});

test("camp : sauvegarde accepte l’usure au-delà de l’ancien plafond", () => {
  const s = setup();
  scene(s);
  const u = s.units.find((u) => u.owner === 1)!;
  u.campWeaponUses = { [u.activeWeaponId!]: 58 };
  const restored = E.decode(E.encode(s)).units.find((t) => t.id === u.id)!;
  assert.equal(restored.campWeaponUses![u.activeWeaponId!], 58);
});
