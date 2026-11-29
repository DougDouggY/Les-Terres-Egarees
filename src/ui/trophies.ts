import { trophyArt, rarityNames } from "./trophy-art";
import { trophyDefinitions } from "../data/trophies";
import { TrophyStore } from "../profile/trophies";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function openTrophies(root: HTMLElement, store: TrophyStore) {
  if (root.querySelector(".trophy-menu")) return;
  const overlay = document.createElement("div");
  overlay.className = "modal-back trophy-menu";
  let filter = "all";
  const render = () => {
    try {
      const p = store.read(),
        count = trophyDefinitions.filter((t) => !!p.unlocked[t.id]).length;
      overlay.innerHTML = `<section class="modal trophy-collection" role="dialog" aria-modal="true" aria-label="Trophées"><header><div><span class="eyebrow">VOS AVENTURES</span><h2>Trophées <small>${count} / ${trophyDefinitions.length} · ${Math.round((100 * count) / trophyDefinitions.length)} %</small></h2></div><button data-trophy-close aria-label="Fermer les trophées">×</button></header><p>Conservés sur ce navigateur, indépendamment de vos sauvegardes. Les essais techniques ne comptent pas.</p><label class="trophy-filter">Afficher<select data-trophy-filter aria-label="Filtrer les trophées"><option value="all" ${filter === "all" ? "selected" : ""}>Tous</option><option value="earned" ${filter === "earned" ? "selected" : ""}>Obtenus</option><option value="remaining" ${filter === "remaining" ? "selected" : ""}>À obtenir</option></select></label><div class="trophy-grid">${trophyDefinitions
        .filter(
          (t) =>
            filter === "all" ||
            (filter === "earned" ? !!p.unlocked[t.id] : !p.unlocked[t.id]),
        )
        .map((t) => {
          const unlocked = !!p.unlocked[t.id],
            secret = t.hidden && !unlocked;
          return `<article class="trophy-card ${unlocked ? "unlocked" : "locked"}" data-rarity="${t.rarity}" ${secret ? 'data-secret="true"' : `data-trophy-id="${t.id}"`}><img class="trophy-illustration" src="${trophyArt(t, secret)}" alt="" width="64" height="64" loading="lazy"><div><h3>${esc(secret ? "Trophée caché" : t.title)}</h3>${secret ? "" : `<small class="trophy-rarity">${rarityNames[t.rarity]}${!t.available ? " · À venir" : ""}</small>`}<p>${esc(secret ? "Poursuivez l’aventure pour découvrir ce trophée." : t.description)}</p>${secret ? "" : unlocked ? `<small>Débloqué le ${new Date(p.unlocked[t.id]).toLocaleDateString("fr-FR")}</small>` : `<progress max="${t.target}" value="${Math.min(t.target, p.totals[t.counter] ?? 0)}" aria-label="${esc(t.title)}"></progress><small>${Math.min(t.target, p.totals[t.counter] ?? 0)} / ${t.target}</small>`}</div></article>`;
        })
        .join(
          "",
        )}</div><footer><button data-trophy-reset>Réinitialiser les trophées</button><button data-trophy-close class="primary">Fermer</button></footer></section>`;
    } catch (error) {
      overlay.innerHTML = `<section class="modal"><h2>Trophées</h2><p role="alert">${esc((error as Error).message)}</p><button data-trophy-reset>Réinitialiser les trophées</button><button data-trophy-close>Fermer</button></section>`;
    }
  };
  overlay.addEventListener("change", (e) => {
    const select = (e.target as HTMLElement).closest<HTMLSelectElement>(
      "[data-trophy-filter]",
    );
    if (select) {
      filter = select.value;
      render();
    }
  });
  overlay.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest("button");
    if (!el) return;
    e.stopPropagation();
    if (el.hasAttribute("data-trophy-close")) overlay.remove();
    if (el.hasAttribute("data-trophy-reset")) {
      const confirm = document.createElement("div");
      confirm.className = "modal-back trophy-reset";
      confirm.innerHTML =
        '<section class="modal" role="alertdialog" aria-modal="true" aria-label="Confirmer la réinitialisation des trophées"><h2>Réinitialiser les trophées ?</h2><p>Tous les trophées et leurs compteurs seront remis à zéro. Vos parties et sauvegardes seront conservées.</p><p role="status"></p><button data-reset-cancel>Annuler</button><button data-reset-confirm>Confirmer la réinitialisation</button></section>';
      confirm.addEventListener("click", (event) => {
        event.stopPropagation();
        const b = (event.target as HTMLElement).closest("button");
        if (b?.hasAttribute("data-reset-cancel")) confirm.remove();
        if (b?.hasAttribute("data-reset-confirm")) {
          try {
            store.reset();
            confirm.remove();
            render();
          } catch {
            confirm.querySelector('[role="status"]')!.textContent =
              "Impossible d’enregistrer la réinitialisation. Réessayez.";
          }
        }
      });
      root.append(confirm);
      confirm.querySelector<HTMLButtonElement>("[data-reset-cancel]")!.focus();
    }
  });
  render();
  root.append(overlay);
  overlay.querySelector<HTMLButtonElement>("[data-trophy-close]")?.focus();
}

const notificationQueue: string[] = [];
let notifying = false;
export function notifyTrophies(ids: string[]) {
  notificationQueue.push(...ids);
  if (!notifying) nextNotification();
}
function nextNotification() {
  const id = notificationQueue.shift(),
    t = trophyDefinitions.find((t) => t.id === id);
  if (!t) {
    notifying = false;
    return;
  }
  notifying = true;
  const box = document.createElement("aside");
  box.className = "trophy-notice";
  box.dataset.rarity = t.rarity;
  box.setAttribute("role", "status");
  box.innerHTML = `<img src="${trophyArt(t)}" alt="" width="52" height="52"><span><small>Trophée obtenu · ${rarityNames[t.rarity]}</small><strong>${esc(t.title)}</strong></span>`;
  document.body.append(box);
  setTimeout(() => {
    box.remove();
    nextNotification();
  }, 3500);
}
