import { createAllianceReview } from "../../src/game/alliance-review";
import {
  applyPostludeIntent,
  beginAlliancePostlude,
} from "../../src/game/alliance-postlude";
export function chapterThreeFixture(complete = true) {
  const s = createAllianceReview();
  delete s.developmentTest;
  delete s.sandbox;
  const act = (
    owner: 1 | 2,
    intent: Parameters<typeof applyPostludeIntent>[3],
  ) => {
    if (!applyPostludeIntent(s, owner, s.alliancePostlude!.revision, intent))
      throw Error("Accord de test refusé");
  };
  beginAlliancePostlude(s, 2);
  for (const [owner, indices] of [
    [1, [0, 1]],
    [2, [2, 3]],
  ] as const)
    for (const i of indices)
      act(owner, { action: "claim", unit: `c2-recruit-${i}` });
  act(1, { action: "ready" });
  act(2, { action: "ready" });
  act(1, { action: "advance" });
  act(2, { action: "advance" });
  act(1, { action: "name", name: "Les Veilleurs" });
  act(1, { action: "ready" });
  act(2, { action: "ready" });
  if (complete) {
    act(1, { action: "advance" });
    act(2, { action: "advance" });
  }
  return s;
}
