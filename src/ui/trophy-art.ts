import type { TrophyDefinition } from "../data/trophies";
import illustrations from "../assets/trophies/illustrations.json";
const images = import.meta.glob("../assets/trophies/*.{png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
const placeholder = new URL(
  "../assets/trophies/placeholder.svg",
  import.meta.url,
).href;
type Cell = { atlas: string; column: number; row: number };
type Atlas = { file: string; columns: number; rows: number };
export function trophyRegion(t: TrophyDefinition) {
  const custom = images[`../${t.image}`];
  if (custom) return { url: custom, column: 0, row: 0, columns: 1, rows: 1 };
  const cell = (illustrations.icons as Record<string, Cell>)[t.id];
  const atlas =
    cell && (illustrations.atlases as Record<string, Atlas>)[cell.atlas];
  if (!atlas)
    return { url: placeholder, column: 0, row: 0, columns: 1, rows: 1 };
  return {
    url: images[`../assets/trophies/${atlas.file}`],
    column: cell.column,
    row: cell.row,
    columns: atlas.columns,
    rows: atlas.rows,
  };
}
/** One transparent atlas region is used both for the picture and its exact black silhouette. */
export function trophyIcon(t: TrophyDefinition, secret = false, size = 64) {
  const r = trophyRegion(t),
    x = r.columns === 1 ? 0 : (100 * r.column) / (r.columns - 1),
    y = r.rows === 1 ? 0 : (100 * r.row) / (r.rows - 1);
  const style = `--trophy-url:url('${r.url}');--trophy-grid:${r.columns * 100}% ${r.rows * 100}%;--trophy-position:${x}% ${y}%;--trophy-size:${size}px`;
  return `<span class="trophy-illustration trophy-art${secret ? " trophy-secret" : ""}" style="${style}" aria-hidden="true" data-art-state="${secret ? "hidden" : "visible"}"><span class="${secret ? "trophy-art-silhouette" : "trophy-art-image"}"></span>${secret ? '<b class="trophy-question">?</b>' : ""}</span>`;
}
export const rarityNames = {
  bronze: "Bronze",
  silver: "Argent",
  gold: "Or",
  legendary: "Légendaire",
};
