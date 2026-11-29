import { isGearId } from "./gear";
import { weaponCatalog } from "../data/weapons";
import { randomPercent } from "./rng";
import type { Campaign } from "./types";

/** Percentages, not fractions. Wear is counted per use, never per round. */
export const equipmentBalance = {
  freshBreakPercent: 0.02,
  wearGrowth: 1.14,
  guaranteedBreakUses: 70,
  salvageBasePercent: 5,
  salvagePerAgility: 0.4,
  salvageMaximumPercent: 15,
} as const;

export function equipmentBreakChance(uses: number) {
  const n = Math.max(0, Math.floor(uses));
  return n >= equipmentBalance.guaranteedBreakUses
    ? 100
    : Math.min(
        100,
        equipmentBalance.freshBreakPercent * equipmentBalance.wearGrowth ** n,
      );
}
export function equipmentSalvageChance(agility: number) {
  return Math.min(
    equipmentBalance.salvageMaximumPercent,
    equipmentBalance.salvageBasePercent +
      Math.max(0, Math.floor(agility)) * equipmentBalance.salvagePerAgility,
  );
}
/** Official campaigns use these rules in every chapter; visual trials stay repeatable. */
export function equipmentRulesEnabled(s: Campaign) {
  return !!s.campBattle?.equipmentTrial || (!s.sandbox && !s.unitReview);
}

/** Separate stream: wear/loot rolls cannot change the hit/crit sequence. Saved with the campaign. */
export function randomEquipmentPercent(s: Campaign) {
  const rng = { seed: s.equipmentSeed ?? (s.seed ^ 0x9e3779b9) >>> 0 };
  const value = randomPercent(rng);
  s.equipmentSeed = rng.seed;
  return value;
}

export function validateEquipmentState(s: Campaign) {
  const count = (n: unknown) =>
    Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 71;
  if (
    s.equipmentSeed !== undefined &&
    (!Number.isInteger(s.equipmentSeed) ||
      s.equipmentSeed < 0 ||
      s.equipmentSeed > 0xffffffff)
  )
    throw Error("Hasard d’équipement invalide");
  for (const u of s.units) {
    if (
      (u.spareWeapons !== undefined &&
        (!Array.isArray(u.spareWeapons) ||
          u.spareWeapons.length > 10 ||
          u.spareWeapons.some(
            (w) => !w || !weaponCatalog[w.id] || !count(w.uses),
          ))) ||
      (u.shieldUses !== undefined && !count(u.shieldUses)) ||
      (u.shieldBroken !== undefined && typeof u.shieldBroken !== "boolean") ||
      (u.equipmentSalvageRolled !== undefined &&
        typeof u.equipmentSalvageRolled !== "boolean") ||
      (u.campWeaponUses !== undefined &&
        (!u.campWeaponUses ||
          typeof u.campWeaponUses !== "object" ||
          Object.values(u.campWeaponUses).some((n) => !count(n))))
    )
      throw Error("Usure d’équipement invalide");
  }
  if (
    s.equipmentSalvage !== undefined &&
    (!Array.isArray(s.equipmentSalvage) ||
      s.equipmentSalvage.length > s.units.length ||
      s.equipmentSalvage.some(
        (p) =>
          !p ||
          !s.units.some((u) => u.id === p.actor && u.owner !== 0) ||
          !s.units.some((u) => u.id === p.enemy && u.owner === 0) ||
          !Array.isArray(p.items) ||
          p.items.length > 10 ||
          p.items.some(
            (i) =>
              !i ||
              (!["bandages", "torch"].includes(i.id) && !isGearId(i.id)) ||
              (i.broken !== undefined && typeof i.broken !== "boolean") ||
              (i.uses !== undefined && !count(i.uses)) ||
              (i.shieldUses !== undefined && !count(i.shieldUses)) ||
              (i.shieldBroken !== undefined &&
                typeof i.shieldBroken !== "boolean"),
          ),
      ))
  )
    throw Error("Butin d’équipement invalide");
}
