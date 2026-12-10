import { encode } from "./save";
import type { Campaign } from "./types";

const key = "lte-automatic-saves-v1";
export type AutomaticSave = {
  scope: string;
  revision: number;
  time: number;
  payload: string;
};

export function automaticSaves(): AutomaticSave[] {
  try {
    const saves: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(saves))
      return saves.filter(
        (s): s is AutomaticSave =>
          s &&
          typeof s.scope === "string" &&
          Number.isSafeInteger(s.revision) &&
          Number.isFinite(s.time) &&
          typeof s.payload === "string",
      );
  } catch {}
  return [];
}

export function storeAutomaticSave(
  campaign: Campaign,
  scope: string,
  revision = 0,
) {
  const payload = encode(structuredClone(campaign));
  const saves = automaticSaves();
  const previous = saves.find((s) => s.scope === scope);
  if (previous?.payload === payload && previous.revision === revision) return;
  const recent = [{ scope, revision, payload, time: Date.now() }, ...saves]
    .filter(
      (s, i, entries) =>
        entries.slice(0, i).filter((entry) => entry.scope === s.scope).length <
        3,
    )
    .slice(0, 9);
  localStorage.setItem(key, JSON.stringify(recent));
}
