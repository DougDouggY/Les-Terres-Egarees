/** Display only; combat HP and statistics are never changed here. */
export function vitalityState(hp: number, max: number) {
  const ratio = hp / Math.max(1, max);
  return ratio <= 0.25 ? "critical" : ratio <= 0.55 ? "wounded" : "healthy";
}
