import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
import { physicalItems } from "../src/ui/gear-inventory";
function setup(cls = "raider") {
  const s = E.createCampaign(["north", "knight"]);
  s.phase = "battle";
  s.scene = null;
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  E.assignClass(a, cls);
  a.x = 10;
  a.y = 10;
  b.x = 11;
  b.y = 10;
  a.hp = a.maxHp = 1000;
  b.hp = b.maxHp = 1000;
  s.common = { round: 1, index: 0, queue: [a.id, b.id] };
  s.active = 1;
  E.upgradeCampaignEquipment(s);
  return { s, a, b };
}
test("migration : hache, épée et un seul bouclier ; inventaire physique de quatre places", () => {
  const { s, a } = setup();
  a.potions = 1;
  assert.deepEqual(
    a.equipment!.items.map((i) => i.id),
    ["axe", "round_shield", "sword"],
  );
  assert.equal(E.campInventory(a).length, 4);
  assert.equal(E.activeWeapon(a).visual, "axe-shield");
  const sword = a.equipment!.items.find((i) => i.id === "sword")!;
  E.setGearHand(a, sword.key);
  assert.equal(E.activeWeapon(a).visual, "sword-shield");
  assert.ok(E.hasShield(a));
  const first = JSON.stringify(a.equipment);
  E.upgradeCampaignEquipment(s);
  assert.equal(JSON.stringify(a.equipment), first);
});
test("deux mains : restrictions, armes à deux mains et parade sans bouclier", () => {
  const { a } = setup();
  const shield = E.equippedShield(a)!;
  E.stowGear(a, shield.key);
  assert.equal(E.hasShield(a), false);
  E.setGearHand(a, shield.key, 1);
  assert.equal(E.hasShield(a), true);
  const sword = a.equipment!.items.find((i) => i.id === "sword")!;
  assert.throws(() => E.setGearHand(a, sword.key, 1));
  assert.equal(E.gearCompatible(a, "great_sword"), false);
  const archer = setup("hunter").a;
  assert.equal(archer.equipment!.hands[0], archer.equipment!.hands[1]);
  assert.equal(archer.equipment!.items.length, 1);
  E.validateGear(archer);
});
test("un seul bâton physique de sorcier, compteur commun aux attaques et aux soins", () => {
  const { s, a, b } = setup("sorcerer");
  const staff = E.equippedStaff(a)!;
  assert.deepEqual(
    a.equipment!.items.map((i) => i.id),
    ["sorcerer_staff"],
  );
  assert.ok(E.canAttack(a, b));
  const ally = s.units.find((u) => u.owner === 1 && u !== a)!;
  ally.x = 10;
  ally.y = 11;
  ally.hp = ally.maxHp - 2;
  E.healTarget(s, a, ally);
  assert.equal(staff.uses, 1);
  const battle = E.resolve(s, a, b);
  const strike = battle.strikes.find((t) => t.attacker === a.id)!;
  assert.equal(strike.gearWear?.[0].before, 1);
  E.applyStrike(s, strike);
  assert.equal(staff.uses, 2);
  staff.uses = 70;
  ally.hp -= 2;
  E.healTarget(s, a, ally);
  assert.equal(staff.broken, true);
  assert.equal(E.canAttack(a, b), false);
  assert.equal(E.canHealTarget(s, a, ally), false);
  const shaman = setup("shaman");
  assert.equal(E.equippedStaff(shaman.a)!.id, "druid_staff");
  assert.equal(E.canAttack(shaman.a, shaman.b), false);
});
test("double arme : deux objets et deux compteurs ; la casse ne détruit pas l’autre", () => {
  const { s, a, b } = setup("drengr");
  const first = E.gearHand(a, 0)!,
    second = E.gearHand(a, 1)!;
  assert.equal(first.id, "sword");
  assert.equal(second.id, "sword");
  assert.notEqual(first.key, second.key);
  first.uses = 70;
  a.agility = b.agility;
  const battle = E.resolve(s, a, b);
  const hits = battle.strikes.filter((t) => t.attacker === a.id);
  assert.equal(hits.length, 2);
  assert.equal(hits[0].gearWear![0].key, first.key);
  assert.equal(hits[1].gearWear![0].key, second.key);
  for (const hit of battle.strikes) E.applyStrike(s, hit);
  assert.equal(first.broken, true);
  assert.ok(!second.broken);
  assert.equal(second.uses, 1);
  assert.equal(E.activeWeapon(a).attacks, 1);
  const next = E.resolve(s, a, b);
  assert.ok(next.strikes.some((t) => t.attacker === a.id));
});
test("bouclier cassé : parade zéro, visuel conservé, dernier bouclier protégé", () => {
  const { s, a, b } = setup();
  const shield = E.equippedShield(a)!;
  shield.uses = 70;
  b.accuracy = 1000;
  const battle = E.resolve(s, b, a),
    hit = battle.strikes.find((t) => t.defender === a.id && t.hit)!;
  E.applyStrike(s, hit);
  assert.equal(shield.broken, true);
  assert.equal(E.parryChance(b, a), 0);
  assert.equal(E.activeWeapon(a).visual, "axe-shield");
  assert.throws(() => E.discardGear(a, shield.key));
  E.addGearItem(a, { id: "heater_shield" });
  assert.equal(E.canDiscardGear(a, shield.key), true);
  E.discardGear(a, shield.key);
  assert.equal(E.hasShield(a), true);
});
test("objets identiques récupérés : usure indépendante, capacité et sauvegarde", () => {
  const { s, a, b } = setup("nordic_blade");
  a.potions = 0;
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
  const items = a.equipment!.items;
  assert.equal(items.length, 3);
  assert.notEqual(items[1].key, items[2].key);
  assert.equal(items[1].uses, 12);
  assert.equal(items[2].uses, 3);
  assert.deepEqual(
    E.decode(E.encode(s)).units.find((u) => u.id === a.id)!.equipment,
    a.equipment,
  );
  assert.equal(physicalItems(a).length, 3);
});
test("migration préserve usure, vieux inventaires surchargés et réserves ; promotion sans perte", () => {
  const s = E.createCampaign(["north", "knight"]),
    u = s.units.find((u) => u.owner === 1)!;
  u.campWeaponUses = { axe_shield: 29, sword_shield: 7 };
  u.shieldUses = 11;
  u.spareWeapons = [{ id: "axe_shield", uses: 15 }];
  u.potions = 2;
  E.upgradeCampaignEquipment(s);
  assert.equal(u.equipment!.items.find((i) => i.id === "axe")!.uses, 29);
  assert.equal(E.equippedShield(u)!.uses, 11);
  assert.ok(E.campInventory(u).length > 4);
  const before = structuredClone(u.equipment!.items);
  E.assignClass(u, "huscarl");
  for (const item of before)
    assert.ok(
      u.equipment!.items.some(
        (i) => i.key === item.key && i.uses === item.uses,
      ),
    );
  E.validateGear(u);
});
test("sauvegarde refuse une main forgée et un même objet à une main équipé deux fois", () => {
  const { s, a } = setup();
  a.equipment!.hands[1] = "absent";
  assert.throws(() => E.decode(E.encode(s)));
  a.equipment!.hands = [a.equipment!.items[0].key, a.equipment!.items[0].key];
  assert.throws(() => E.validateGear(a));
});
test("liste des compagnons sans jargon et avec bâtons physiques", () => {
  assert.equal(
    E.starterEquipmentLabel("raider"),
    "Hache / Épée · Bouclier rond",
  );
  assert.equal(E.starterEquipmentLabel("shaman"), "Bâton de druide");
  assert.equal(
    E.starterEquipmentLabel("sorcerer", "female"),
    "Bâton de sorcière",
  );
});

test("toutes les classes et les deux sexes : profil initial, portée et statistiques d’arme conservés", () => {
  for (const c of Object.values(E.classes))
    for (const gender of ["male", "female"] as const) {
      const options =
        c.stage === "recruit"
          ? ((c.faction === "north"
              ? ["raider", "nordic_blade"]
              : ["man_at_arms", "spearman"]) as [string, string])
          : undefined;
      const u = E.makeClassUnit(
        `audit-${c.id}-${gender}`,
        1,
        1,
        c.id,
        "Audit",
        10,
        10,
        gender,
        options,
      );
      const before = E.activeWeapon(u);
      E.migrateGear(u);
      E.validateGear(u);
      const after = E.activeWeapon(u);
      assert.deepEqual(
        [
          after.visual,
          after.power,
          after.accuracy,
          after.attacks,
          after.min,
          after.max,
        ],
        [
          before.visual,
          before.power,
          before.accuracy,
          before.attacks,
          before.min,
          before.max,
        ],
        `${c.id} ${gender}`,
      );
    }
});
test("arme récupérée : ses statistiques propres et le sprite de la classe sont conservés", () => {
  const { a } = setup();
  const rusty = E.addGearItem(a, { id: "rusty_sword", uses: 8 });
  E.setGearHand(a, rusty.key);
  assert.equal(E.activeWeapon(a).visual, "sword-shield");
  assert.equal(E.activeWeapon(a).power, E.weaponCatalog.rusty_sword.power);
  assert.equal(
    E.activeWeapon(a).accuracy,
    E.weaponCatalog.rusty_sword.accuracy,
  );
});
test("ours et bannière gardent leurs équipements et états existants", () => {
  const { s, a } = setup("hamrammr");
  a.bearForm = true;
  assert.equal(E.activeWeapon(a).visual, "claws");
  assert.ok(E.offensiveReady(a));
  a.bearForm = false;
  assert.equal(E.activeWeapon(a).visual, "healing");
  const banner = setup("standard_bearer");
  if (banner.a.classId) {
    E.plantBanner(banner.s, banner.a);
    assert.equal(E.activeWeapon(banner.a).visual, "sword");
  }
});

test("état indicatif : trois seuils, accords et aucune modification de la casse", () => {
  assert.equal(E.equipmentCondition(0), "new");
  assert.equal(E.equipmentCondition(10), "new");
  assert.equal(E.equipmentCondition(11), "good");
  assert.equal(E.equipmentCondition(35), "good");
  assert.equal(E.equipmentCondition(36), "worn");
  assert.equal(E.conditionLabel("sword", 0), "Neuve");
  assert.equal(E.conditionLabel("round_shield", 0), "Neuf");
  assert.equal(E.conditionLabel("axe", 40), "Usée");
  assert.equal(E.conditionLabel("druid_staff", 40), "Usé");
  const before = E.equipmentBreakChance(40);
  assert.match(E.gearName({ id: "sword", uses: 40 }), /Usée/);
  assert.equal(E.equipmentBreakChance(40), before);
  assert.equal(E.gearName({ id: "sword" }), "Épée");
});

test("évolution : arme choisie du Pillard conservée, arme d’entraînement remplacée en main", () => {
  const { a } = setup();
  const sword = a.equipment!.items.find((i) => i.id === "sword")!;
  E.setGearHand(a, sword.key);
  E.assignClass(a, "huscarl");
  assert.equal(E.gearHand(a, 0)!.key, sword.key);
  const s = E.createCampaign(["north", "knight"]),
    u = E.makeClassUnit(
      "recruit-gear",
      2,
      2,
      "squire",
      "Géraud",
      12,
      10,
      "male",
      ["man_at_arms", "spearman"],
    );
  E.migrateGear(u);
  u.level = 10;
  E.promote(s, u, "man_at_arms");
  assert.equal(E.gearHand(u, 0)!.id, "sword");
  assert.ok(u.equipment!.items.some((i) => i.id === "training_sword"));
});

test("impossible de ranger une arme utilisable, un remplacement reste possible", () => {
  const { a } = setup();
  const weapon = E.gearHand(a, 0)!;
  const before = structuredClone(a.equipment);
  assert.throws(() => E.stowGear(a, weapon.key), /rester équipée/);
  assert.deepEqual(a.equipment, before);
  const sword = a.equipment!.items.find((i) => i.id === "sword")!;
  E.setGearHand(a, sword.key);
  assert.equal(E.gearHand(a, 0)!.key, sword.key);
});
test("jeter la dernière arme requiert une confirmation explicite, même pour un bâton", () => {
  for (const cls of ["nordic_blade", "shaman", "hunter"]) {
    const { a } = setup(cls),
      weapon = E.gearHand(a, 0)!;
    const before = structuredClone(a.equipment);
    assert.equal(E.discardNeedsUnarmedConfirmation(a, weapon.key), true);
    assert.throws(() => E.discardGear(a, weapon.key), /Confirmez/);
    assert.deepEqual(a.equipment, before);
    E.discardGear(a, weapon.key, true);
    assert.equal(a.campUnarmed, true);
    assert.equal(E.usableGearWeapons(a).length, 0);
    assert.equal(a.equipment!.items.length, 0);
  }
});
test("une arme de remplacement disponible est équipée automatiquement après un abandon ou un ancien rangement", () => {
  const { s, a } = setup();
  const axe = E.gearHand(a, 0)!,
    sword = a.equipment!.items.find((i) => i.id === "sword")!;
  assert.equal(E.discardNeedsUnarmedConfirmation(a, axe.key), false);
  E.discardGear(a, axe.key);
  assert.equal(E.gearHand(a, 0)!.key, sword.key);
  assert.equal(a.campUnarmed, false);
  a.equipment!.hands = [null, null];
  E.upgradeCampaignEquipment(s);
  assert.equal(E.gearHand(a, 0)!.key, sword.key);
  sword.broken = true;
  a.equipment!.hands = [null, null];
  E.upgradeCampaignEquipment(s);
  assert.equal(E.usableGearWeapons(a).length, 0);
});
