import type { Campaign } from "../game/types";
import { armyRoster, deploymentLimit } from "../game/army";
import { unitClass } from "../game/classes";
import { openReadOnlyCharacter } from "./read-only-character";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function openArmy(
  host: HTMLElement,
  s: Campaign,
  own: 1 | 2 | undefined,
  send: (id: string, reserve: boolean) => void,
  close: () => void,
) {
  host.querySelector(".army-modal")?.remove();
  const layer = document.createElement("div");
  layer.className = "modal-back army-modal";
  layer.innerHTML = `<section class="modal army-management"><button data-army-close class="close-unit" aria-label="Fermer l’armée">×</button><h2>Votre armée</h2><p>Les réservistes restent dans l’armée. Leur progression et leur équipement sont conservés. Le déploiement se prépare entre les batailles.</p>${[
    1, 2,
  ]
    .map(
      (n) =>
        `<h3>${esc(s.playerNames?.[n - 1] ?? `Joueur ${n}`)} · ${s.units.filter((u) => u.owner === n && !u.campAlly && !u.summonedBy && u.hp > 0).length}/${deploymentLimit} déployés</h3>${armyRoster(
          s,
          n as 1 | 2,
        )
          .map((u) => {
            const reserve = !!s.armyReserve?.some((t) => t.id === u.id);
            return `<article><button data-army-inspect="${u.id}">${esc(u.name)} · ${esc(unitClass(u).name)} · Nv. ${u.level}</button><span>${u.hp <= 0 ? "Tombé au combat" : reserve ? "En réserve" : "Déployé"}${u.leader ? " · Chef" : ""}</span><button data-army-toggle="${u.id}" data-reserve="${!reserve}" ${(own && own !== n) || u.leader || u.hp <= 0 || !["summary", "camp"].includes(s.phase) || !!s.scene ? "disabled" : ""}>${reserve ? "Déployer" : "Mettre en réserve"}</button></article>`;
          })
          .join("")}`,
    )
    .join("")}</section>`;
  layer.onclick = (e) => {
    e.stopPropagation();
    const b = (e.target as Element).closest<HTMLElement>(
      "[data-army-close],[data-army-inspect],[data-army-toggle]",
    );
    if (e.target === layer || b?.hasAttribute("data-army-close")) {
      layer.remove();
      close();
      return;
    }
    if (b?.dataset.armyInspect) {
      const u = armyRoster(s).find((t) => t.id === b.dataset.armyInspect)!;
      openReadOnlyCharacter(host, s, u);
    } else if (b?.dataset.armyToggle) {
      send(b.dataset.armyToggle, b.dataset.reserve === "true");
    }
  };
  host.append(layer);
}
