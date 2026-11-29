/** Reproducible Monte Carlo. Supply model is explicit, not a claim of full campaign balance. */
import {
  equipmentBreakChance,
  equipmentSalvageChance,
} from "../src/game/equipment-balance";
import { randomPercent } from "../src/game/rng";
const rng = { seed: 0x12345678 },
  samples = 200_000;
const lifetimes: number[] = [];
for (let i = 0; i < samples; i++) {
  let uses = 0;
  while (randomPercent(rng) >= equipmentBreakChance(uses)) uses++;
  lifetimes.push(uses + 1);
}
lifetimes.sort((a, b) => a - b);
const mean = lifetimes.reduce((a, b) => a + b, 0) / samples;
let survival = 1;
for (let i = 0; i < 10; i++) survival *= 1 - equipmentBreakChance(i) / 100;
console.log(
  JSON.stringify(
    {
      samples,
      meanUses: +mean.toFixed(2),
      medianUses: lifetimes[samples / 2],
      p10: lifetimes[samples * 0.1],
      p90: lifetimes[samples * 0.9],
      firstTenBreakPercent: +((1 - survival) * 100).toFixed(3),
      breakPercentAtUses: Object.fromEntries(
        [0, 10, 20, 30, 40, 50, 60, 70].map((n) => [
          n,
          +equipmentBreakChance(n).toFixed(3),
        ]),
      ),
    },
    null,
    2,
  ),
);
// 40 kills, 65% shield-bearing enemies/players, 80% compatible recovered gear,
// 85% retained (capacity/selection). Shields are worn on connected/parried hits.
// Fast units attack more often: the agility loot bonus is tested against that extra wear.
for (const [name, agility, hits] of [
  ["lent", 4, 2.5],
  ["moyen", 8, 3],
  ["rapide", 12, 3.5],
] as const) {
  const kills = 40,
    trials = 30_000;
  let lost = 0,
    recovered = 0;
  for (let t = 0; t < trials; t++) {
    let weaponUses = 0,
      shieldUses = 0;
    const shielded = randomPercent(rng) < 65;
    for (let k = 0; k < kills; k++) {
      const strikes =
        Math.floor(hits) + (randomPercent(rng) < (hits % 1) * 100 ? 1 : 0);
      for (let a = 0; a < strikes; a++) {
        if (randomPercent(rng) < equipmentBreakChance(weaponUses)) {
          lost++;
          weaponUses = 0;
        } else weaponUses++;
      }
      const incoming = 1 + (randomPercent(rng) < 50 ? 1 : 0);
      if (shielded)
        for (let a = 0; a < incoming; a++) {
          if (randomPercent(rng) < equipmentBreakChance(shieldUses)) {
            lost++;
            shieldUses = 0;
          } else shieldUses++;
        }
      if (randomPercent(rng) < equipmentSalvageChance(agility)) {
        const gear = 1 + (randomPercent(rng) < 65 ? 1 : 0);
        for (let a = 0; a < gear; a++)
          if (randomPercent(rng) < 80 && randomPercent(rng) < 85) recovered++;
      }
    }
  }
  console.log(
    JSON.stringify({
      name,
      agility,
      kills,
      lootChance: equipmentSalvageChance(agility),
      broken: +(lost / trials).toFixed(2),
      usableGearRecovered: +(recovered / trials).toFixed(2),
      net: +((recovered - lost) / trials).toFixed(2),
    }),
  );
}
