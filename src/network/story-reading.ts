import type { Campaign } from "../game/types";
import { sharedChapterScene } from "../game/cooperation";
/** A scene is read locally; only its completion crosses the network. */
export function readingScene(id: string) {
  return !["prologue", "c1-title", "c2-title", "c1-choice"].includes(id);
}
export function acknowledgeScene(
  s: Campaign,
  reader: 1 | 2,
  id: string,
  page: number,
) {
  const p = s.chapter1?.pending;
  if (!p || p.id !== id || p.page !== page || !readingScene(id)) return false;
  const parallelArrival = id === "arrival-1";
  if (!parallelArrival && !sharedChapterScene(id) && reader !== p.owner)
    return false;
  p.sceneReadBy ??= [];
  if (!p.sceneReadBy.includes(reader)) p.sceneReadBy.push(reader);
  return (
    (!parallelArrival && !sharedChapterScene(id)) || p.sceneReadBy.length === 2
  );
}
export function sameReadingScene(a: Campaign | null, b: Campaign) {
  const x = a?.chapter1?.pending,
    y = b.chapter1?.pending;
  return !!x && !!y && x.id === y.id && x.page === y.page && readingScene(x.id);
}
