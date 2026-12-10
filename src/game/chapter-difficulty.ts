import type { Campaign } from "./types";
/** Freeze at chapter creation; reserves count, temporary NPC allies and dead units do not. */
export function chapterArmyLevel(s: Campaign, owner?: 1 | 2, minimum = 3) {
  const levels = [...s.units, ...(s.armyReserve ?? [])]
    .filter(
      (u) =>
        u.owner !== 0 &&
        (!owner || u.owner === owner) &&
        u.hp > 0 &&
        !u.campAlly &&
        !u.summonedBy,
    )
    .map((u) => u.level)
    .sort((a, b) => a - b);
  if (!levels.length) return minimum;
  const mid =
    (levels[Math.floor((levels.length - 1) / 2)] +
      levels[Math.floor(levels.length / 2)]) /
    2;
  return Math.max(minimum, Math.min(18, Math.round(mid)));
}
