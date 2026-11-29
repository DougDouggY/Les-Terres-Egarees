import * as E from "../src/engine";
import { hashSeed } from "../src/game/rng";
const s = E.createCampaign(["north", "knight"]);
s.sandbox = true;
s.sandboxFlat = true;
s.merged = true;
const a = E.makeClassUnit("audit-a", 1, 1, "nordic_blade", "A", 10, 10),
  b = E.makeClassUnit("audit-b", 0, 1, "skeleton", "B", 11, 10);
a.hp = a.maxHp = b.hp = b.maxHp = 5000;
b.agility = 0;
s.units = [a, b];
const accuracy = [];
for (const p of [80, 84, 90, 94, 95]) {
  a.accuracy = p - E.activeWeapon(a).accuracy;
  let hits = 0,
    total = 0,
    missBoth = 0;
  for (let i = 0; i < 10000; i++) {
    s.seed = hashSeed(`accuracy-${p}-${i}`);
    const attacks = E.resolve(s, a, b).strikes.filter(
      (t) => t.attacker === a.id,
    );
    hits += attacks.filter((t) => t.hit).length;
    total += attacks.length;
    if (attacks.length === 2 && attacks.every((t) => !t.hit)) missBoth++;
  }
  accuracy.push({
    displayed: E.forecast(a, b, s).hit,
    hits,
    total,
    observed: (100 * hits) / total,
    missBothPer10000: missBoth,
  });
}
const comparisons = [
  "raider",
  "nordic_blade",
  "north_warrior",
  "hunter",
  "swordsman",
  "man_at_arms",
].map((id) => {
  const u = E.makeClassUnit("audit-class", 1, 1, id, id, 10, 10);
  const foe = E.makeClassUnit(
    "audit-foe",
    0,
    1,
    "skeleton",
    "Foe",
    id === "hunter" ? 12 : 11,
    10,
  );
  const f = E.forecast(u, foe, s);
  return {
    class: id,
    hp: u.maxHp,
    strength: u.strength,
    defense: u.defense,
    agility: u.agility,
    effectiveAgility: E.effectiveAgility(u),
    weapon: E.activeWeapon(u).name,
    shield: E.hasShield(u),
    damage: f.damage,
    strikes: f.strikes,
    hit: f.hit,
  };
});
console.log(
  JSON.stringify(
    {
      samplesPerAccuracy: 10000,
      accuracy,
      comparisons,
      note: "Les parades constituent un jet séparé après une touche. Aucune statistique modifiée par cet audit.",
    },
    null,
    2,
  ),
);
