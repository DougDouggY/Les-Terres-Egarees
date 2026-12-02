import { mixedMusicVolume, mixedEffectVolume } from "../audio-mix";
import sources from "../../docs/audio/pixabay-sources.json";
import type { GameAudio } from "../audio";
const labels: Record<string, string> = {
  "music-title": "Accueil · extrait calme (1 min 10)",
  "music-title-full": "Accueil · piste complète de référence",
  "music-explore": "Voyage · To Adventure (RPG)",
  "music-explore-ambient": "Voyage · ancienne ambiance médiévale",
  "music-tactics": "Proposition · tactique / tension — HonorGuard",
  "music-story-retro": "Proposition · dialogue rétro — Save As",
  "music-refuge": "Proposition · refuge / repos — RPG City",
  "armor-impact": "Proposition · épée sur armure",
  "shield-alternative": "Proposition · épée sur bouclier métallique",
  "arrow-alternative": "Proposition · corde d’arc / départ de flèche",
  "menu-confirm": "Menu · clic discret",
  "music-story": "Dialogues et attente du partenaire",
  "music-battle": "Combat · piste complète, fond discret",
  sword: "Coup d’épée",
  shield: "Parade au bouclier",
  arrow: "Départ de flèche",
  "arrow-impact": "Impact de flèche",
  axe: "Coup de hache",
  swing: "Arme dans l’air",
  step: "Pas légers",
  "step-armor": "Pas lourds / armure",
  fire: "Impact de feu",
  "fire-whoosh": "Départ de boule de feu",
  heal: "Soins",
  thunder: "Foudre / tonnerre",
};
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
/** One player: switching recordings and leaving the screen stop the previous sound. */
export function openAudioPreview(
  root: HTMLElement,
  back: () => void,
  gameAudio: GameAudio,
) {
  const resume = gameAudio.pauseForPreview();
  let disposed = false,
    selection = "";
  root.innerHTML = `<main class="audio-preview"><header><button data-audio-back>← Accueil</button><h1>Essai des sons</h1></header><p>Écoutez les sons en jeu et les propositions RPG à comparer. La musique du jeu est suspendue pendant cet essai.</p><div class="audio-library">${[
    true,
    false,
  ]
    .map(
      (music) =>
        `<section><h2>${music ? "Musiques" : "Bruitages"}</h2><div class="audio-choices">${sources
          .filter((s) => s.key.startsWith("music-") === music)
          .map(
            (s) =>
              `<button data-audio-track="${s.key}" aria-pressed="false">${esc(labels[s.key] ?? s.title)}</button>`,
          )
          .join("")}</div></section>`,
    )
    .join(
      "",
    )}</div><section class="audio-player"><h2 data-audio-name>Choisissez un enregistrement</h2><audio controls preload="metadata" aria-label="Lecteur des musiques et bruitages"></audio><div><button data-audio-replay disabled>Rejouer</button><button data-audio-stop disabled>Arrêter</button><label><input type="checkbox" data-audio-loop> Écouter en boucle</label></div><p data-audio-status role="status"></p><p data-audio-credit></p></section></main>`;
  const audio = root.querySelector("audio")!;
  const status = root.querySelector<HTMLElement>("[data-audio-status]")!;
  const play = async () => {
    try {
      await audio.play();
    } catch (e) {
      if (!disposed && (e as DOMException).name !== "AbortError")
        status.textContent =
          "Appuyez sur Lecture dans le lecteur pour lancer le son.";
    }
  };
  const choose = (key: string) => {
    const recording = sources.find((s) => s.key === key);
    if (!recording || disposed) return;
    audio.pause();
    selection = key;
    audio.src = `${import.meta.env.BASE_URL}${recording.file}?v=${import.meta.env.VITE_APP_REVISION || "local"}`;
    audio.volume = recording.key.startsWith("music-")
      ? mixedMusicVolume(
          gameAudio.settings().music,
          recording.key === "music-title-full"
            ? "title"
            : recording.key === "music-explore-ambient"
              ? "explore"
              : recording.key === "music-tactics"
                ? "battle"
                : ["music-story-retro", "music-refuge"].includes(recording.key)
                  ? "story"
                  : (recording.key.replace("music-", "") as
                      "title" | "explore" | "story" | "battle"),
        )
      : mixedEffectVolume(gameAudio.settings().effects, recording.key);
    status.textContent = "Chargement…";
    root.querySelector("[data-audio-name]")!.textContent =
      labels[key] ?? recording.title;
    root.querySelector("[data-audio-credit]")!.innerHTML =
      `${esc(recording.title)} — ${esc(recording.author)} · <a href="${esc(recording.source)}" target="_blank" rel="noopener noreferrer">Source Pixabay</a>`;
    root
      .querySelectorAll<HTMLButtonElement>("[data-audio-track]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.audioTrack === key)),
      );
    root
      .querySelectorAll<HTMLButtonElement>(
        "[data-audio-replay],[data-audio-stop]",
      )
      .forEach((b) => (b.disabled = false));
    void play();
  };
  const visibility = () => {
    if (document.hidden) audio.pause();
  };
  document.addEventListener("visibilitychange", visibility);
  audio.onloadedmetadata = () => {
    status.textContent = `Durée : ${Math.floor(audio.duration / 60)} min ${Math.floor(
      audio.duration % 60,
    )
      .toString()
      .padStart(2, "0")} s`;
  };
  audio.onerror = () => {
    status.textContent =
      "Cet enregistrement n’a pas pu être chargé. Vous pouvez réessayer.";
  };
  root
    .querySelectorAll<HTMLButtonElement>("[data-audio-track]")
    .forEach((b) => (b.onclick = () => choose(b.dataset.audioTrack!)));
  root.querySelector<HTMLButtonElement>("[data-audio-replay]")!.onclick =
    () => {
      if (selection) {
        audio.currentTime = 0;
        void play();
      }
    };
  root.querySelector<HTMLButtonElement>("[data-audio-stop]")!.onclick = () => {
    audio.pause();
    audio.currentTime = 0;
  };
  root.querySelector<HTMLInputElement>("[data-audio-loop]")!.onchange = (e) =>
    (audio.loop = (e.target as HTMLInputElement).checked);
  function dispose() {
    if (disposed) return;
    disposed = true;
    audio.pause();
    document.removeEventListener("visibilitychange", visibility);
    audio.onloadedmetadata = null;
    audio.onerror = null;
    audio.removeAttribute("src");
    audio.load();
    resume();
  }
  root.querySelector<HTMLButtonElement>("[data-audio-back]")!.onclick = () => {
    dispose();
    back();
  };
  return dispose;
}
