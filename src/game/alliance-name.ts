export const normaliseAllianceName = (s: string) =>
  s.normalize("NFC").trim().replace(/\s+/gu, " ");
export function allianceCastleName(name: string) {
  const n = normaliseAllianceName(name);
  if (/^les\s+/i.test(n)) return "Château des " + n.replace(/^les\s+/i, "");
  if (/^le\s+/i.test(n)) return "Château du " + n.replace(/^le\s+/i, "");
  if (/^la\s+/i.test(n)) return "Château de la " + n.replace(/^la\s+/i, "");
  if (/^l[’']/i.test(n)) return "Château de l’" + n.slice(2);
  return "Château " + (/^[aeiouyhàâéèêëîïôùûüœ]/i.test(n) ? "d’" : "de ") + n;
}
