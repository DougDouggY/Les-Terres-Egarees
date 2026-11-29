import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
function duel() {
  const s = E.createCampaign(["north", "knight"]);
  s.scene = null;
  s.phase = "battle";
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  a.x = 10;
  a.y = 10;
  b.x = 11;
  b.y = 10;
  a.hp = a.maxHp = 1000;
  b.hp = b.maxHp = 1000;
  return { s, a, b };
}
test("usure neuve très rare, exponentielle, garantie au plafond", () => {
  assert.equal(E.equipmentBreakChance(0), 0.02);
  let survival = 1;
  for (let n = 0; n < 70; n++) {
    assert.ok(E.equipmentBreakChance(n + 1) >= E.equipmentBreakChance(n));
    if (n < 10) survival *= 1 - E.equipmentBreakChance(n) / 100;
  }
  assert.ok((1 - survival) * 100 < 0.4);
  assert.equal(E.equipmentBreakChance(70), 100);
  assert.equal(E.equipmentBreakChance(1000), 100);
});
test("récupération modeste, liée à l’agilité et plafonnée", () => {
  assert.equal(E.equipmentSalvageChance(0), 5);
  assert.equal(E.equipmentSalvageChance(10), 9);
  assert.equal(E.equipmentSalvageChance(100), 15);
});
test("usure hors camp, aucun changement du hasard toucher/critique, application unique", () => {
  const { s, a, b } = duel();
  const copy = structuredClone(s);
  copy.sandbox = true;
  const battle = E.resolve(s, a, b),
    plain = E.resolve(
      copy,
      copy.units.find((u) => u.id === a.id)!,
      copy.units.find((u) => u.id === b.id)!,
    );
  assert.deepEqual(
    battle.strikes.map((x) => [x.hit, x.critical, x.damage]),
    plain.strikes.map((x) => [x.hit, x.critical, x.damage]),
  );
  assert.equal(s.seed, copy.seed);
  const hit = battle.strikes[0];
  E.applyStrike(s, hit);
  const before = JSON.stringify(s);
  E.applyStrike(s, hit);
  assert.equal(JSON.stringify(s), before);
  assert.equal(a.campWeaponUses?.[hit.campWear!.weapon], 1);
});
test("bouclier usé sur un coup reçu/paré, pas sur esquive, casse annule la parade", () => {
  const { s, a, b } = duel();
  E.assignClass(b, "man_at_arms");
  b.hp = b.maxHp = 1000;
  a.accuracy = 0;
  let r = E.resolve(s, a, b);
  for (const x of r.strikes.filter((x) => x.defender === b.id && !x.hit))
    assert.equal(x.shieldWear, undefined);
  a.accuracy = 1000;
  b.shieldUses = 70;
  r = E.resolve(s, a, b);
  const hit = r.strikes.find((x) => x.defender === b.id && x.hit)!;
  assert.ok(hit);
  assert.equal(hit.shieldWear?.broken, true);
  E.applyStrike(s, hit);
  assert.equal(b.shieldBroken, true);
  assert.equal(E.hasShield(b), false);
  assert.equal(E.parryChance(a, b), 0);
});
test("butin hors chapitre II : tirage unique, usure et queue persistantes, capacité réelle", () => {
  const { s, a, b } = duel();
  b.carriedWeapons = ["sword"];
  b.potions = 0;
  b.campWeaponUses = { sword: 20 };
  s.equipmentSeed = 1972; // deterministic seed giving a successful roll
  while (true) {
    const rng = structuredClone(s);
    if (E.randomEquipmentPercent(rng) < E.equipmentSalvageChance(a.agility))
      break;
    s.equipmentSeed!++;
  }
  E.rollCampSalvage(s, a, b);
  assert.equal(E.salvageQueue(s).length, 1);
  E.rollCampSalvage(s, a, b);
  assert.equal(E.salvageQueue(s).length, 1);
  E.assignClass(a, "swordsman");
  a.carriedWeapons = [];
  a.potions = 0;
  a.campUnarmed = true;
  const restored = E.decode(E.encode(s));
  assert.equal(E.salvageQueue(restored).length, 1);
  E.confirmCampLoot(restored, [0], true);
  const hero = restored.units.find((u) => u.id === a.id)!;
  assert.equal(hero.campWeaponUses?.sword, 20);
  assert.equal(hero.campUnarmed, false);
  assert.equal(E.salvageQueue(restored).length, 0);
});

test("durée moyenne analytique entre 45 et 47 usages, sans promesse de durée fixe", () => {
  let alive = 1,
    expected = 0;
  for (let n = 0; n <= 70; n++) {
    expected += alive;
    alive *= 1 - E.equipmentBreakChance(n) / 100;
  }
  assert.ok(expected > 45 && expected < 47);
});
test("soin réussi use le même bâton ; soin impossible et bandage ne l’usent pas", () => {
  const { s, a, b } = duel();
  E.assignClass(a, "sorcerer");
  s.common = { round: 1, index: 0, queue: [a.id] };
  s.active = a.owner as 1;
  const ally = s.units.find((u) => u.owner === a.owner && u.id !== a.id)!;
  ally.x = 10;
  ally.y = 11;
  ally.hp = ally.maxHp;
  assert.throws(() => E.healTarget(s, a, ally));
  assert.equal(Boolean(a.campWeaponUses), false);
  ally.hp -= 2;
  E.healTarget(s, a, ally);
  assert.equal(a.campWeaponUses?.spell, 1);
  ally.hp -= 2;
  a.potions = 1;
  E.heal(s, a, ally);
  assert.equal(a.campWeaponUses?.spell, 1);
  ally.hp -= 2;
  a.campWeaponUses!.spell = 70;
  E.healTarget(s, a, ally);
  assert.equal(a.campUnarmed, true);
  assert.equal(E.canHealTarget(s, a, ally), false);
  assert.equal(E.canAttack(a, b), false);
  assert.ok(!a.carriedWeapons?.includes("healing_focus"));
});
test("sauvegarde conserve l’usure du bouclier et refuse les compteurs invalides", () => {
  const { s, a } = duel();
  a.shieldUses = 32;
  a.shieldBroken = true;
  const restored = E.decode(E.encode(s)).units.find((u) => u.id === a.id)!;
  assert.equal(restored.shieldUses, 32);
  assert.equal(restored.shieldBroken, true);
  a.shieldUses = -1;
  assert.throws(() => E.decode(E.encode(s)));
});
test("icônes : armes et boucliers séparés, écu et bouclier rond intacts/brisés", async () => {
  const { inventoryIcon } = await import("../src/ui/item-icons");
  assert.match(inventoryIcon("axe_shield", "round"), /data-item-icon="axe"/);
  assert.match(
    inventoryIcon("axe_shield", "round"),
    /data-item-icon="round_shield"/,
  );
  assert.match(
    inventoryIcon("sword_shield", "heater", true),
    /data-item-icon="broken_heater_shield"/,
  );
  assert.match(
    inventoryIcon("lance_shield", "heater"),
    /data-item-icon="lance"/,
  );
});

test("une arme identique en réserve garde sa propre usure et survit à la casse de la première", () => {
  const { s, a, b } = duel();
  E.assignClass(a, "swordsman");
  a.potions = 0;
  a.campWeaponUses = { sword: 70 };
  s.equipmentSalvage = [
    {
      actor: a.id,
      enemy: b.id,
      items: [
        { id: "sword", uses: 12 },
        { id: "sword", uses: 3 },
      ],
    },
  ];
  E.confirmCampLoot(s, [0, 1], true);
  assert.equal(E.campInventory(a).length, 3);
  assert.deepEqual(a.spareWeapons, [
    { id: "sword", uses: 12 },
    { id: "sword", uses: 3 },
  ]);
  E.breakCarriedWeapon(a, "sword");
  assert.equal(a.campUnarmed, false);
  assert.equal(a.campWeaponUses!.sword, 12);
  assert.deepEqual(a.spareWeapons, [{ id: "sword", uses: 3 }]);
  s.common = { round: 1, index: 0, queue: [a.id] };
  s.active = 1;
  E.equipWeapon(s, a, "spare-0");
  assert.equal(a.campWeaponUses!.sword, 3);
  assert.deepEqual(a.spareWeapons, [{ id: "sword", uses: 12 }]);
  const restored = E.decode(E.encode(s)).units.find((u) => u.id === a.id)!;
  assert.deepEqual(restored.spareWeapons, a.spareWeapons);
  a.potions = 1;
  s.equipmentSalvage = [
    { actor: a.id, enemy: b.id, items: [{ id: "sword" }, { id: "sword" }] },
  ];
  assert.throws(() => E.confirmCampLoot(s, [0, 1], true));
});
