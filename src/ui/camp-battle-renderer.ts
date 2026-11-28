import type { Campaign } from "../game/types";
import { militaryCamp } from "../data/kingdom-camp-military";
import { MilitaryCampRenderer } from "./kingdom-camp-military-renderer";
let renderer: MilitaryCampRenderer | undefined;
let loading: Promise<void> | undefined;
let cached: HTMLCanvasElement | null = null,
  version = "";
export function campBattleLayer(s: Campaign) {
  if (!loading)
    loading = (async () => {
      const paths = [
        "regional-tiles.png",
        "kingdom-camp/buildings-layered.png",
        "kingdom-camp/military-life.png",
        "chapter-5-6/fortress-materials.png",
        "kingdom-camp/compact-buildings.png",
        "kingdom-camp/compact-buildings-burned.png",
      ];
      const images = await Promise.all(
        paths.map(async (path) => {
          const image = new Image();
          image.src = import.meta.env.BASE_URL + "assets/" + path;
          await image.decode();
          return image;
        }),
      );
      renderer = new MilitaryCampRenderer(
        militaryCamp(),
        images[0],
        images[1],
        images[2],
        images[3],
        images[4],
        images[5],
      );
    })().catch((error) => {
      loading = undefined;
      console.error("Chargement du camp impossible", error);
    });
  if (!renderer) return null;
  const next = s.campBattle!.burned.slice().sort().join(",");
  if (!cached || next !== version) {
    version = next;
    cached = renderer.layer(new Set(s.campBattle!.burned));
  }
  return cached;
}

/** The first scene is not exposed until its actual terrain is drawable. */
export async function prepareCampBattleLayer(s: Campaign) {
  campBattleLayer(s);
  await loading;
  if (!renderer) throw Error("Impossible de charger le terrain du camp.");
  return campBattleLayer(s)!;
}
