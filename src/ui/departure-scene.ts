import type { Faction } from "../game/types";
import boarding from "../assets/ui/departure/north-boarding.png";
import sea from "../assets/ui/departure/north-sea.png";
import northStorm from "../assets/ui/departure/north-storm.png";
import wreck from "../assets/ui/departure/north-wreck.png";
import preparation from "../assets/ui/departure/knight-preparation.png";
import convoy from "../assets/ui/departure/knight-convoy.png";
import knightStorm from "../assets/ui/departure/knight-storm.png";
import chaos from "../assets/ui/departure/knight-chaos.png";
const stories = {
  north: [
    {
      image: boarding,
      text: "Les préparatifs achevés, votre groupe embarque pour la traversée vers l’ouest.",
    },
    {
      image: sea,
      text: "Les côtes familières s’éloignent. Devant vous, la mer s’étend jusqu’à l’horizon.",
    },
    {
      image: northStorm,
      text: "Au cœur d’une nuit, une tempête éclate. D’une couleur rouge surnaturelle, elle n’a rien de celles que vous connaissez.",
    },
    {
      image: wreck,
      text: "Une vague emporte le drakkar. Dans la tourmente rouge, vous perdez vos compagnons de vue.",
    },
  ],
  knight: [
    {
      image: preparation,
      text: "Votre groupe vérifie ses armes et son équipement. Le convoi ne devrait plus tarder.",
    },
    {
      image: convoy,
      text: "Vous progressez à couvert entre les arbres. À travers les branches, les premiers chariots apparaissent ; votre groupe se prépare à l’embuscade.",
    },
    {
      image: knightStorm,
      text: "Avant que vous n’ayez pu agir, le ciel s’embrase. Une tempête rouge s’abat sur la route et le convoi.",
    },
    {
      image: chaos,
      text: "Éclairs, branches et débris se mêlent au vent. Dans ce chaos, vous ne distinguez bientôt plus que quelques silhouettes… puis plus rien.",
    },
  ],
} as const;
/** Faction-specific reading after the shared departure barrier. */
export function showDeparture(
  root: HTMLElement,
  faction: Faction,
  complete: () => void,
) {
  const frames = stories[faction];
  let page = 0,
    finished = false;
  for (const frame of frames) {
    const image = new Image();
    image.src = frame.image;
  }
  const next = () => {
    if (finished) return;
    if (page === frames.length - 1) {
      finished = true;
      complete();
    } else {
      page++;
      render();
    }
  };
  const render = () => {
    const frame = frames[page];
    root.innerHTML = `<main class="departure-scene" tabindex="-1" data-departure-faction="${faction}" data-departure-page="${page}" aria-label="${faction === "north" ? "La traversée des Vikings" : "Le départ des Chevaliers"}"><figure><img src="${frame.image}" alt="${frame.text}" decoding="async"></figure><section class="departure-caption"><p>${frame.text}</p><nav><button data-departure-back ${page === 0 ? "disabled" : ""}>Précédent</button><button class="primary" data-departure-next>${page === frames.length - 1 ? "Terminer" : "Suite ▾"}</button></nav></section></main>`;
    root
      .querySelector("[data-departure-next]")!
      .addEventListener("click", next);
    root
      .querySelector("[data-departure-back]")!
      .addEventListener("click", () => {
        if (page > 0) {
          page--;
          render();
        }
      });
    const main = root.querySelector<HTMLElement>(".departure-scene")!;
    main.onkeydown = (e) => {
      if (
        (e.key === "Enter" || e.key === " ") &&
        !(e.target as HTMLElement).closest("button")
      ) {
        e.preventDefault();
        e.stopPropagation();
        next();
      }
    };
    main.focus({ preventScroll: true });
  };
  render();
}
