import { castlePlanState } from "../game/chapter3";
import {
  compositePlan,
  loadPlanArtwork,
  type PlanArtwork,
} from "../rendering/plan-renderer";

let artwork: PlanArtwork | undefined;
let loading = false;
let surface: HTMLCanvasElement | undefined;
let rendered = "";
export function campaignCastleLayer(opened: readonly number[]) {
  if (!artwork) {
    if (!loading) {
      loading = true;
      void loadPlanArtwork()
        .then((images) => {
          artwork = images;
        })
        .catch(console.error);
    }
    return undefined;
  }
  const signature = opened.join(",");
  if (!surface || signature !== rendered) {
    surface = compositePlan(castlePlanState(opened), artwork);
    rendered = signature;
  }
  return surface;
}
