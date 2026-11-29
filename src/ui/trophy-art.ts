import type { TrophyDefinition } from "../data/trophies";
const images = import.meta.glob("../assets/trophies/*.{png,webp}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;
const placeholder = new URL(
  "../assets/trophies/placeholder.svg",
  import.meta.url,
).href;
const hidden = new URL("../assets/trophies/hidden.svg", import.meta.url).href;
export const trophyArt = (t: TrophyDefinition, secret = false) =>
  secret ? hidden : (images[`../${t.image}`] ?? placeholder);
export const rarityNames = {
  bronze: "Bronze",
  silver: "Argent",
  gold: "Or",
  legendary: "Légendaire",
};
