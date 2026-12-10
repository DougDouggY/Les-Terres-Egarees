import castleRepairs from "../assets/ui/castle-repairs.webp?url";
import castleClearance from "../assets/ui/castle-clearance.webp?url";
import worldAtlas from "../assets/ui/world-journey-map.webp?url";
import { homeCastle } from "../data/world-journey";
import { defaultTeamColors, teamPalette } from "../game/team-colors";
import type { Campaign } from "../game/types";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function chapterThreeMarkup(
  s: Campaign,
  waiting: boolean,
  checkpointFailed: boolean,
) {
  const progress = s.chapter3!;
  const next = (label: string) =>
    `<button class="primary" data-action="castle-continue" ${waiting ? "disabled" : ""}>${waiting ? "En attente de votre partenaire…" : label}</button>`;
  const save = '<button data-action="save">Sauvegarder</button>';
  let content: string;
  if (progress.stage === "journey")
    content = `<h1>Le château est en vue</h1>${next("Continuer")}`;
  else if (progress.stage === "arrival")
    content = `<p>Chapitre III</p><h1>Le château oublié</h1><p>Il est midi lorsque les deux expéditions atteignent le château.</p><p><strong>Maëlys</strong> Les Sans-Repos s’abritent dans les lieux sombres pendant le jour. Si nous entrons, nous risquons de les réveiller.</p>${next("Entrer dans le château")}${save}`;
  else if (progress.stage === "installation")
    content = `<h1>Le château est sécurisé</h1><p><strong>Maëlys</strong> Méfiez-vous de la nuit. Les Sans-Repos se réveillent quand la lumière baisse.</p><p>Deux jours passent. Les expéditions dégagent les salles et consolident les ouvertures.</p><div class="castle-installation"><figure><img src="${castleClearance}" alt="Rangement des salles"></figure><figure><img src="${castleRepairs}" alt="Réparations modestes dans le château"></figure></div>${next("Installer l’alliance")}${save}`;
  else {
    const color =
      teamPalette[s.teamColors?.player1 ?? defaultTeamColors.player1].rgb.join(
        ",",
      );
    content = `<h1>Un nouveau foyer</h1><p>Votre alliance possède désormais son propre refuge. Derrière ces murailles, vous pouvez enfin reprendre votre souffle. Mais votre aventure est loin d’être terminée…</p><figure class="castle-world"><div><img src="${worldAtlas}" alt="Carte du monde"><span class="journey-garrison" style="left:${homeCastle.x * 100}%;top:${homeCastle.y * 100}%;--garrison-color:rgb(${color})"><span></span></span></div><figcaption>${escape(progress.castleName ?? "")}</figcaption></figure><h2>Fin du chapitre III</h2><p>${checkpointFailed ? "La sauvegarde automatique a échoué. Utilisez Sauvegarder pour conserver votre progression." : "Votre progression est sauvegardée."} L’aventure reprendra au chapitre IV lors d’une prochaine mise à jour.</p><div class="modal-actions">${save}<button data-action="army">Armée et réserve</button><button data-action="title">Retour au menu principal</button></div>`;
  }
  return `<main class="summary-screen" data-chapter-three="${progress.stage}"><section>${content}</section></main>`;
}
