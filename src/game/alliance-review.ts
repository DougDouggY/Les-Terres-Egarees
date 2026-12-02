/** Disposable end-of-chapter fixture. Never reads or writes real saves. */
import { createChapterTwoReview } from "./chapter-two-review";
import { beginChapterTwo } from "./chapter2";
import { advanceChapterLine } from "./prologue";
import { beginCampBattle } from "./camp-battle";
export function createAllianceReview() {
  const s = createChapterTwoReview("travelers");
  for (let n = 0; s.chapter2?.stage !== "awaiting-battle" && n < 400; n++) {
    if (s.chapter1?.pending) advanceChapterLine(s);
    else beginChapterTwo(s);
  }
  if (!beginCampBattle(s)) throw Error("Camp de test inaccessible");
  s.scene = null;
  if (s.chapter1) delete s.chapter1.pending;
  s.campBattle!.roundStarted = 1;
  s.campBattle!.intro = "done";
  s.campBattle!.dialogue = [];
  s.campBattle!.stage = "complete";
  s.campBattle!.prison = "freed";
  s.units.filter((u) => u.owner === 0).forEach((u) => (u.hp = 0));
  s.phase = "summary";
  return s;
}
