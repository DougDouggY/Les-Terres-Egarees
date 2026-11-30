import type { Faction } from "../game/types";
import boarding from "../assets/ui/departure/north-boarding.png";
import sea from "../assets/ui/departure/north-sea.png";
import northStorm from "../assets/ui/departure/north-storm.png";
import wreck from "../assets/ui/departure/north-wreck.png";
import preparation from "../assets/ui/departure/knight-preparation.png";
import forest from "../assets/ui/departure/knight-forest.png";
import convoy from "../assets/ui/departure/knight-convoy.png";
import knightStorm from "../assets/ui/departure/knight-storm.png";
const stories = {
  north: [
    {
      image: boarding,
      title: "Le départ",
      text: "Les derniers préparatifs sont terminés. Votre groupe embarque pour la traversée vers l’ouest.",
    },
    {
      image: sea,
      title: "Au large",
      text: "Le drakkar quitte les côtes familières. Devant vous, la mer s’étend jusqu’à l’horizon.",
    },
    {
      image: northStorm,
      title: "La tempête rouge",
      text: "Le ciel s’assombrit d’une lueur écarlate. Le vent se déchaîne et les vagues frappent la coque.",
    },
    {
      image: wreck,
      title: "Le naufrage",
      text: "Une vague emporte le drakkar. Dans la tourmente rouge, vous perdez vos compagnons de vue.",
    },
  ],
  knight: [
    {
      image: preparation,
      title: "Les préparatifs",
      text: "Votre groupe vérifie ses armes et son équipement. Le convoi ne devrait plus tarder.",
    },
    {
      image: forest,
      title: "À travers les bois",
      text: "Vous progressez à couvert entre les arbres, vers la route où doit passer le convoi.",
    },
    {
      image: convoy,
      title: "L’embuscade",
      text: "À travers les branches, les premiers chariots apparaissent. Votre groupe se tient prêt à agir.",
    },
    {
      image: knightStorm,
      title: "La tempête rouge",
      text: "Soudain, une tempête écarlate engloutit la forêt. Dans le fracas du vent, la route et les chariots disparaissent à vos yeux.",
    },
  ],
} as const;
/** Local, independent reading before submitting this player's completed party. */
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
    root.innerHTML = `<main class="departure-scene" tabindex="-1" data-departure-faction="${faction}" data-departure-page="${page}" aria-label="${faction === "north" ? "La traversée des Vikings" : "Le départ des Chevaliers"}"><figure><img src="${frame.image}" alt="${frame.text}" decoding="async"></figure><section class="departure-caption"><span class="departure-progress">${page + 1} / ${frames.length}</span><h1>${frame.title}</h1><p>${frame.text}</p><nav><button data-departure-back ${page === 0 ? "disabled" : ""}>Précédent</button><button class="primary" data-departure-next>${page === frames.length - 1 ? "Terminer l’introduction" : "Continuer"}</button></nav></section></main>`;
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
