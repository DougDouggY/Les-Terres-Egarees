import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
import {
  characterSheet,
  characterPage,
  classDescription,
} from "../src/ui/character-sheet";
test("character inventory is the default with its assigned portrait and numeric HP/XP", () => {
  const s = E.createCampaign(["north", "knight"]),
    u = s.units[0];
  u.potions = 1;
  const html = characterSheet(u, true);
  assert.ok(html.includes("Inventaire"));
  assert.ok(html.includes("character-portrait-slot"));
  assert.ok(html.includes("identity-portrait"));
  assert.ok(html.includes(u.portraitAsset!));
  assert.ok(!html.includes("bar xp"));
  assert.ok(!html.includes("bar hp"));
  assert.ok(!html.includes("Portée"));
  assert.ok(!html.includes("ÉQUIPÉ"));
  assert.ok(html.includes("Bandages"));
  assert.ok(characterPage(u, "stats").includes('role="meter"'));
  assert.ok(!/évol|promotion/i.test(classDescription(u)));
  const enemy = E.makeClassUnit("foe", 0, 1, "spearman", "Lancier", 1, 1);
  const other = characterSheet(enemy, false);
  assert.ok(!other.includes("<dt>EXP"));
  assert.ok(!other.includes('data-action="equip-'));
});
test("legacy consumable quantities now hold bandages that restore the real configured HP", () => {
  const s = E.createCampaign(["north", "knight"]),
    u = s.units[0];
  u.maxHp = 40;
  u.hp = 5;
  u.potions = 2;
  E.heal(s, u);
  assert.equal(u.hp, 20);
  assert.equal(u.potions, 1);
  const back = E.decode(E.encode(s)).units.find((t) => t.id === u.id)!;
  assert.equal(back.potions, 1);
  assert.equal(back.hp, 20);
  assert.ok(
    characterPage(back, "inventory", "bandages", true).includes("Rend 15 PV"),
  );
});

test("custom names remain safe in the profile and its tooltip", () => {
  const u = E.createCampaign(["north", "knight"]).units[0];
  u.name = "constructor";
  assert.ok(characterSheet(u).includes("constructor"));
  u.name = "<script>";
  assert.ok(!characterSheet(u).includes("<script>"));
});

test("experience is shown on two digits without a denominator", () => {
  const u = E.createCampaign(["north", "knight"]).units[0];
  for (const [xp, formatted] of [
    [0, "00"],
    [7, "07"],
    [99, "99"],
  ] as const) {
    u.xp = xp;
    const html = characterSheet(u);
    assert.ok(html.includes(`<dt>EXP</dt><dd>${formatted}</dd>`));
    assert.ok(!html.includes("/100"));
  }
});

test("statistiques : quatre jauges continues, précision/mouvement/vue/parade numériques et onglet conservé", () => {
  const s = E.createCampaign(["north", "knight"]),
    u = s.units[0];
  const page = characterPage(u, "stats");
  assert.equal((page.match(/role="meter"/g) || []).length, 4);
  for (const stat of ["PRÉC", "MVT", "VUE", "PAR"])
    assert.ok(!page.includes(`aria-label="${stat}"`));
  assert.ok(
    characterSheet(u, false, s, "stats").includes('data-character-tab="stats"'),
  );
  assert.ok(characterSheet(u, false, s, "stats").includes("Statistiques"));
  assert.equal(E.INVENTORY_CAPACITY, 4);
});

test("inventaire : chaque bandage occupe un emplacement visible", () => {
  const u = E.createCampaign(["north", "knight"]).units[0];
  u.carriedWeapons = ["axe_shield"];
  u.potions = 2;
  const html = characterPage(u, "inventory");
  assert.equal((html.match(/class="character-item /g) || []).length, 4);
  assert.ok(html.includes("character-item-bandages-2"));
  assert.ok(
    characterPage(u, "inventory", "bandages-2", true).includes("Utiliser"),
  );
});
