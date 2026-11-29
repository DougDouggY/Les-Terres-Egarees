import { writeFileSync } from "node:fs";
import { trophyDefinitions, evolutionTrophyEdges } from "../src/data/trophies";
const labels = {
  bronze: "Bronze",
  silver: "Argent",
  gold: "Or",
  legendary: "Légendaire",
};
writeFileSync(
  "docs/trophies-catalogue.json",
  JSON.stringify(trophyDefinitions, null, 2) + "\n",
);
const rows = trophyDefinitions.map(
  (t) =>
    `| ${t.id} | ${t.title} | ${t.description} | ${labels[t.rarity]} | ${t.hidden ? "Oui" : "Non"} | ${t.available ? "Actif" : `À venir : ${t.pendingReason}`} | ${t.image} |`,
);
writeFileSync(
  "docs/trophies-catalogue.md",
  `# Catalogue des trophées\n\n${trophyDefinitions.length} trophées, dont ${trophyDefinitions.filter((t) => t.available).length} actifs et ${trophyDefinitions.filter((t) => !t.available).length} préparés pour la suite. ${evolutionTrophyEdges.length} transitions de classes réellement définies, sans doublons de sexe.\n\nLes deux voies personnelles de Géraud proviennent du même registre que le scénario. Aucun jeune Viking nommé n’existe encore : aucun identifiant fictif n’est utilisé pour son trophée.\n\nLes 84 logos sont générés et répartis dans six planches transparentes, référencées par src/assets/trophies/illustrations.json. Les trophées cachés utilisent la silhouette noire de leur propre logo avec un point d’interrogation. Un fichier individuel 256 × 256 portant le nom indiqué ci-dessous peut remplacer un logo à la compilation.\n\n| Identifiant | Nom | Condition | Rareté | Caché | Disponibilité | Illustration |\n| --- | --- | --- | --- | --- | --- | --- |\n${rows.join("\n")}\n`,
);
