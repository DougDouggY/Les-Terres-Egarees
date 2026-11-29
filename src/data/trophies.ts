import { classes } from "./classes";
import { namedRecruitPaths } from "./recruit-paths";
export type TrophyRarity = "bronze" | "silver" | "gold" | "legendary";
export type TrophyDefinition = {
  id: string;
  title: string;
  description: string;
  counter: string;
  target: number;
  hidden: boolean;
  rarity: TrophyRarity;
  image: string;
  available: boolean;
  pendingReason?: string;
  meta?: "evolutions" | "all";
};
const list: TrophyDefinition[] = [];
function add(
  id: string,
  title: string,
  description: string,
  rarity: TrophyRarity = "bronze",
  hidden = false,
  counter = id,
  target = 1,
  pendingReason?: string,
) {
  list.push({
    id,
    title,
    description,
    counter,
    target,
    hidden,
    rarity,
    image: `assets/trophies/${id}.png`,
    available: !pendingReason,
    ...(pendingReason ? { pendingReason } : {}),
  });
}
add(
  "storm-drakkar",
  "La colère des dieux",
  "Terminer le prologue Viking et survivre à la tempête rouge à bord du drakkar.",
);
add(
  "storm-convoy",
  "Le convoi des survivants",
  "Terminer le prologue Chevalier et survivre à l’attaque du convoi.",
);
add(
  "our-home",
  "Notre foyer",
  "Réussir le chapitre III et s’installer dans le château.",
  "silver",
  true,
  "our-home",
  1,
  "Le chapitre III est encore une carte de test, sans conclusion scénarisée officielle.",
);
add(
  "story-end",
  "La fin de l’errance",
  "Terminer l’histoire principale.",
  "gold",
  true,
  "story-end",
  1,
  "La fin de l’histoire n’est pas encore développée.",
);
add("geraud", "La relève", "Recruter le jeune écuyer Géraud.", "bronze", true);
add(
  "past-blood",
  "Le sang du passé",
  "Faire porter à Géraud le coup fatal à son ancien capitaine au chapitre I.",
  "silver",
  true,
);
add(
  "sister",
  "Les liens du sang",
  "Faire porter à Maëlys le coup fatal à sa sœur.",
  "silver",
  true,
  "sister",
  1,
  "L’événement de la sœur de Maëlys n’existe pas encore ; aucun personnage de remplacement n’est utilisé.",
);
add(
  "geraud-legend",
  "De l’écuyer à la légende",
  "Accompagner Géraud : écuyer niveau 10, classe de base niveau 20, puis classe supérieure niveau 20.",
  "gold",
  true,
);
add(
  "north-heir",
  "L’héritier du Nord",
  "Accompagner le jeune Viking novice : novice niveau 10, classe de base niveau 20, puis classe supérieure niveau 20.",
  "gold",
  true,
  "north-heir",
  1,
  "Aucun jeune Viking novice nommé n’est encore recruté dans le scénario. Son identité ne sera pas remplacée par une simple classe.",
);
add(
  "hostile-recruit",
  "D’ennemi à frère d’armes",
  "Recruter une unité initialement hostile.",
  "silver",
  true,
);
add(
  "all-recruits",
  "Personne ne reste derrière",
  "Recruter tous les personnages facultatifs disponibles dans une même aventure.",
  "gold",
  true,
  "all-recruits",
  1,
  "Le registre complet des recrutements facultatifs de l’aventure n’est pas encore défini.",
);
for (const [faction, names] of [
  [
    "sans",
    [
      "Reposez en paix",
      "Le repos éternel",
      "Le fléau des morts",
      "Le cauchemar des morts",
    ],
  ],
  [
    "kingdom",
    [
      "Ennemis de la couronne",
      "La couronne vacille",
      "Le fléau de Valdren",
      "La chute d’un royaume",
    ],
  ],
  [
    "ecorcheurs",
    [
      "La chasse aux Écorcheurs",
      "Les chasseurs deviennent les proies",
      "La terreur des Écorcheurs",
      "Sans pitié",
    ],
  ],
] as const)
  for (const [i, n] of [10, 100, 500, 1000].entries())
    add(
      `kills-${faction}-${n}`,
      names[i],
      `Éliminer ${n} ${faction === "sans" ? "Sans-Repos" : faction === "kingdom" ? "unités hostiles du Royaume de Valdren" : "Écorcheurs hostiles"}.`,
      i === 0 ? "bronze" : i === 1 ? "silver" : "gold",
      faction === "ecorcheurs",
      `kills-${faction}`,
      n,
      faction === "ecorcheurs"
        ? "Aucune troupe d’Écorcheurs hostiles n’est encore présente dans les chapitres officiels jouables."
        : undefined,
    );
add("critical", "C’était calculé", "Réussir son premier coup critique.");
add(
  "one-hp",
  "À un cheveu de la mort",
  "Survivre à une attaque avec exactement un point de vie restant.",
  "bronze",
  true,
);
add(
  "triple-dodge",
  "Intouchable",
  "Esquiver trois attaques consécutives avec la même unité, y compris entre plusieurs duels.",
  "silver",
);
add(
  "triple-parry",
  "Même pas mal",
  "Réussir trois parades consécutives avec la même unité, y compris entre plusieurs duels.",
  "gold",
);
add(
  "goliath",
  "David contre Goliath",
  "Éliminer un ennemi ayant au moins cinq niveaux effectifs de plus, paliers de classes compris.",
  "silver",
);
add(
  "lucky-hit",
  "En plein dans le mille",
  "Réussir une attaque dont la probabilité de toucher était de 10 % ou moins.",
  "silver",
  true,
);
add(
  "unlucky-miss",
  "Comment c’est possible ?",
  "Rater une attaque dont la probabilité de toucher était de 95 % ou plus.",
  "bronze",
  true,
);
add(
  "solo-five",
  "À moi tout seul",
  "Éliminer cinq ennemis avec la même unité durant une bataille.",
  "silver",
);
add(
  "last-second-heal",
  "Pas aujourd’hui",
  "Soigner une unité à laquelle il ne reste qu’un point de vie.",
);
add(
  "iron-defense",
  "Une défense de fer",
  "Réussir une mission défensive sans perdre de personnage.",
  "silver",
  false,
  "iron-defense",
  1,
  "Les missions défensives officielles ne sont pas encore jouables ; le prologue n’est pas assimilé à une mission défensive.",
);
add(
  "five-perfect",
  "Stratège accompli",
  "Remporter cinq batailles consécutives sans perdre de personnage.",
  "gold",
  false,
  "five-perfect",
  1,
  "La campagne officielle actuelle ne comprend que trois batailles distinctes ; les essais de cartes ne comptent pas.",
);
add("levelups", "On apprend vite", "Gagner son premier niveau avec une unité.");
add(
  "level-ten",
  "L’expérience du terrain",
  "Atteindre le niveau 10 avec une unité.",
);
add(
  "base-twenty",
  "Prêt pour la suite",
  "Atteindre le niveau 20 avec une unité de classe de base.",
);
add(
  "base-promotion",
  "Une nouvelle voie",
  "Faire évoluer une classe de base vers une classe supérieure.",
);
add(
  "novice-promotion",
  "De l’apprenti au maître",
  "Faire évoluer un novice vers une classe de base.",
);
add(
  "advanced-twenty",
  "Au sommet de son art",
  "Atteindre le niveau 20 avec une unité de classe supérieure.",
  "silver",
);
const transitionNames: Record<string, string> = {
  berserker: "Une fureur sans limites",
  ironbreaker: "La grande hache",
  huscarl: "La force du Nord",
  clan_healer: "Protecteur du clan",
  drengr: "Deux lames du Nord",
  honor_guard: "L’honneur avant tout",
  master_hunter: "L’œil du grand chasseur",
  tracker: "Sur la piste",
  volva: "Les voix du Nord",
  hamrammr: "La bête intérieure",
  guard_knight: "Au nom du royaume",
  cavalry: "En selle",
  royal_guard: "La garde du roi",
  mounted_spearman: "La lance au galop",
  standard_bearer: "Suivez mon étendard",
  ranger: "La précision du rôdeur",
  pavise_crossbowman: "À l’abri du pavois",
  duelist: "L’art du duel",
  executioner: "Une sentence tranchante",
  necromancer: "Au-delà de la mort",
  archmage: "Maîtrise des arcanes",
};
export const evolutionTrophyEdges = Object.values(classes)
  .flatMap((c) => c.promotions.map((to) => ({ from: c.id, to })))
  .concat(
    Object.values(namedRecruitPaths).flatMap((p) =>
      p.choices.map((to) => ({ from: p.classId, to })),
    ),
  );
for (const { from, to } of evolutionTrophyEdges)
  add(
    `evolution-${from}-${to}`,
    transitionNames[to] ?? `La voie du ${classes[to].name}`,
    `Faire évoluer ${classes[from].name} en ${classes[to].name}.`,
  );
add(
  "all-paths",
  "Toutes les voies",
  "Obtenir tous les trophées d’évolution disponibles dans cette version.",
  "gold",
);
list[list.length - 1].meta = "evolutions";
add(
  "wreck",
  "Les restes de la tempête",
  "Fouiller l’épave du drakkar ou les restes du convoi.",
);
add(
  "salvage-1",
  "Rien ne se perd",
  "Récupérer son premier équipement ennemi.",
  "bronze",
  false,
  "salvage",
  1,
);
add(
  "salvage-50",
  "L’art de la récupération",
  "Récupérer cinquante équipements ennemis.",
  "silver",
  false,
  "salvage",
  50,
);
add(
  "weapon-break",
  "Jusqu’au dernier coup",
  "Briser une arme ou un bâton en l’utilisant au combat.",
);
add(
  "village",
  "Une halte bienvenue",
  "Visiter un village pour la première fois.",
  "bronze",
  false,
  "village",
  1,
  "Les visites des villages régionaux ne sont pas encore disponibles dans une mission officielle. Les bâtiments du camp ne sont pas des villages.",
);
add(
  "scrap-dealer",
  "Marchand de ferraille",
  "Récupérer dix équipements ennemis dans un état Usé.",
  "bronze",
  false,
  "worn-salvage",
  10,
);
add(
  "first-loss",
  "La guerre a un prix",
  "Perdre définitivement son premier compagnon.",
  "bronze",
  true,
);
add(
  "veteran-loss",
  "Je ne t’oublierai pas",
  "Perdre définitivement un compagnon ayant atteint le niveau 20 de sa classe actuelle.",
  "bronze",
  true,
);
add(
  "costly-victory",
  "Pour ceux qui sont tombés",
  "Remporter une bataille durant laquelle un compagnon est mort définitivement.",
  "bronze",
  true,
);
add(
  "all-survive",
  "Ensemble jusqu’au bout",
  "Terminer l’aventure sans perdre définitivement un seul compagnon.",
  "gold",
  false,
  "all-survive",
  1,
  "La conclusion de l’aventure n’est pas encore développée.",
);
for (const [id, title, description, rarity] of [
  [
    "human-sessions",
    "Frères d’armes",
    "Jouer deux sessions distinctes avec le même partenaire humain.",
    "bronze",
  ],
  [
    "coop-heal",
    "Je couvre tes arrières",
    "Soigner une unité appartenant à l’autre joueur humain.",
    "bronze",
  ],
  [
    "coop-finish",
    "Chacun son tour",
    "Éliminer un ennemi précédemment blessé par l’autre joueur humain.",
    "bronze",
  ],
  [
    "coop-rescue",
    "À la rescousse",
    "Terminer son propre affrontement puis intervenir réellement dans celui de son partenaire.",
    "silver",
  ],
  [
    "coop-wins",
    "Deux peuples, une bannière",
    "Remporter dix batailles avec le même partenaire humain.",
    "silver",
  ],
  [
    "coop-end",
    "Jusqu’au bout du monde",
    "Terminer l’aventure en coopération.",
    "gold",
  ],
] as const)
  add(
    id,
    title,
    description,
    rarity,
    false,
    id,
    1,
    "L’adaptateur coopératif ne fournit pas encore d’identité stable de partenaire humain ni de véritables sessions réseau. Le mode solo contrôlant deux équipes n’est pas éligible.",
  );
add(
  "two-destinies",
  "Deux destins, une histoire",
  "Terminer l’aventure une fois en commençant chez les Vikings et une fois chez les Chevaliers.",
  "gold",
  false,
  "two-destinies",
  1,
  "La fin de l’histoire n’est pas encore développée.",
);
add(
  "prison-burned",
  "Des cendres et des chaînes",
  "Voir la prison du chapitre II incendiée avant la libération des prisonniers.",
  "bronze",
  true,
);
add(
  "ally-fallen",
  "Le chef est à terre",
  "Voir Rodéric mis hors combat au chapitre II. Il survit à ses blessures.",
  "bronze",
  true,
);
add(
  "legend",
  "La légende des Terres Égarées",
  "Débloquer tous les autres trophées disponibles dans cette version.",
  "legendary",
);
list[list.length - 1].meta = "all";
const allPaths = list.find((t) => t.id === "all-paths")!;
allPaths.target = evolutionTrophyEdges.length;
const legendary = list.find((t) => t.id === "legend")!;
legendary.target = list.filter((t) => t.available && t.id !== "legend").length;
export const trophyDefinitions: readonly TrophyDefinition[] = list;
