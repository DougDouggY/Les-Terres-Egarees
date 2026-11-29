import { trophyDefinitions } from "../data/trophies";
import type { TrophyJournal } from "../game/trophy-events";
export const trophyStorageKey = "lte-trophies-v1";
type Store = Pick<Storage, "getItem" | "setItem">;
export type TrophyProfile = {
  version: 1;
  totals: Record<string, number>;
  unlocked: Record<string, string>;
  runs: Record<string, Record<string, number>>;
};
const empty = (): TrophyProfile => ({
  version: 1,
  totals: {},
  unlocked: {},
  runs: {},
});
export class TrophyStore {
  constructor(private storage: Store) {}
  read(): TrophyProfile {
    const raw = this.storage.getItem(trophyStorageKey);
    if (!raw) return empty();
    const p = JSON.parse(raw);
    const counts = (r: unknown) =>
      !!r &&
      typeof r === "object" &&
      !Array.isArray(r) &&
      Object.entries(r).every(
        ([key, n]) =>
          key !== "__proto__" &&
          key !== "constructor" &&
          Number.isSafeInteger(n) &&
          (n as number) >= 0,
      );
    if (
      p?.version !== 1 ||
      !counts(p.totals) ||
      !p.runs ||
      typeof p.runs !== "object" ||
      Array.isArray(p.runs) ||
      !Object.values(p.runs).every(counts) ||
      !p.unlocked ||
      typeof p.unlocked !== "object" ||
      Array.isArray(p.unlocked) ||
      Object.values(p.unlocked).some(
        (t) => typeof t !== "string" || !Number.isFinite(Date.parse(t)),
      )
    )
      throw Error(
        "Les trophées enregistrés sont illisibles. Vos parties restent intactes.",
      );
    return p;
  }
  observe(j: TrophyJournal): string[] {
    if (
      !j ||
      typeof j.runId !== "string" ||
      !j.runId ||
      ["__proto__", "constructor"].includes(j.runId)
    )
      throw Error("Journal de trophées invalide");
    const p = this.read(),
      last = p.runs[j.runId] ?? {},
      next = { ...last };
    let changed = false;
    for (const [key, count] of Object.entries(j.counters)) {
      if (
        ["__proto__", "constructor"].includes(key) ||
        !Number.isSafeInteger(count) ||
        count < 0
      )
        continue;
      const delta = Math.max(0, count - (last[key] ?? 0));
      if (delta) {
        p.totals[key] = (p.totals[key] ?? 0) + delta;
        next[key] = count;
        changed = true;
      }
    }
    const earned: string[] = [];
    for (const t of trophyDefinitions)
      if (
        !t.meta &&
        t.available &&
        !p.unlocked[t.id] &&
        (p.totals[t.counter] ?? 0) >= t.target
      ) {
        p.unlocked[t.id] = new Date().toISOString();
        earned.push(t.id);
        changed = true;
      }
    for (const t of trophyDefinitions.filter((t) => t.meta)) {
      if (p.unlocked[t.id]) continue;
      const required =
        t.meta === "evolutions"
          ? trophyDefinitions.filter(
              (x) => x.available && x.id.startsWith("evolution-"),
            )
          : trophyDefinitions.filter((x) => x.available && x.id !== t.id);
      const progress = required.filter((x) => !!p.unlocked[x.id]).length;
      if ((p.totals[t.counter] ?? 0) !== progress) {
        p.totals[t.counter] = progress;
        changed = true;
      }
      if (required.length && required.every((x) => !!p.unlocked[x.id])) {
        p.unlocked[t.id] = new Date().toISOString();
        earned.push(t.id);
        changed = true;
      }
    }
    if (changed) {
      p.runs[j.runId] = next;
      this.storage.setItem(trophyStorageKey, JSON.stringify(p));
    }
    return earned;
  }
  reset() {
    // Keep high-water marks: the current save cannot instantly re-award old trophies.
    let runs: TrophyProfile["runs"] = {};
    try {
      runs = this.read().runs;
    } catch {
      /* Explicit reset also recovers an unreadable trophy profile. */
    }
    this.storage.setItem(
      trophyStorageKey,
      JSON.stringify({ ...empty(), runs }),
    );
  }
}
