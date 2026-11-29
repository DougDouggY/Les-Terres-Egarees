import { equipmentBalance } from "./equipment-balance";
/** Informational estimate only: randomized breakage has no guaranteed remaining-use count. */
export function equipmentConditionPercent(uses: number) {
  return Math.max(
    0,
    100 * (1 - Math.max(0, uses) / equipmentBalance.guaranteedBreakUses),
  );
}
export function equipmentCondition(uses: number) {
  const p = equipmentConditionPercent(uses);
  return p >= 85 ? "new" : p >= 50 ? "good" : "worn";
}
export function conditionLabel(id: string, uses: number, broken = false) {
  const feminine = [
    "sword",
    "axe",
    "lance",
    "crossbow",
    "great_sword",
    "great_axe",
    "rusty_sword",
    "training_sword",
    "training_axe",
    "training_lance",
    "banner_lance",
  ].includes(id);
  if (broken) return feminine ? "Brisée" : "Brisé";
  const c = equipmentCondition(uses);
  return c === "good"
    ? "Bon état"
    : c === "new"
      ? feminine
        ? "Neuve"
        : "Neuf"
      : feminine
        ? "Usée"
        : "Usé";
}
