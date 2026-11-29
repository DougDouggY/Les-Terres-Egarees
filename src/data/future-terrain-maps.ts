import { chapterFourTerrains } from "./chapter-four-terrain";
/** Terrain drafts only: no campaign events, enemies or save identifiers. */
export type TerrainDraft = {
  id: "castle-approach" | "supplies" | "convoy" | "fortress";
  chapterFour?: import("./chapter-four-terrain").ChapterFourTerrain;
  layout?: import("./landscape-drafts").LandscapeDraft;
  title: string;
  atlas: "castle" | "wilds";
  width: number;
  height: number;
  tiles: number[];
  blocked: boolean[];
  start: [number, number];
  destination: [number, number];
};
export function futureTerrainMaps(): TerrainDraft[] {
  return chapterFourTerrains();
}
