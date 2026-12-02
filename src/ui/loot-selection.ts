import type { Campaign, Unit } from "../game/types";
import {
  campInventory,
  exchangeCampLoot,
  INVENTORY_CAPACITY,
  type CampItem,
} from "../game/camp-battle";
import { gearName, isGearId, isShieldItem, gearCompatible } from "../game/gear";
import { inventoryIcon } from "./item-icons";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function showLootSelection(
  host: HTMLElement,
  s: Campaign,
  u: Unit,
  items: CampItem[],
  salvage: boolean,
  done: () => void,
) {
  const layer = document.createElement("div");
  layer.className = "modal-back loot-back";
  layer.dataset.campLoot = "true";
  host.append(layer);
  const selected = new Set<number>(),
    discarded = new Set<number>();
  let exchange = false,
    warnedUnarmed = false;
  const own = campInventory(u);
  const name = (i: CampItem) =>
    i.id === "bandages"
      ? "Bandage"
      : i.id === "torch"
        ? "Torche"
        : isGearId(i.id)
          ? gearName({ ...i, uses: i.uses ?? 0 }, u)
          : i.id;
  const card = (i: CampItem, n: number, ground: boolean) =>
    `<button draggable="true" data-loot-card="${ground ? "ground" : "bag"}-${n}" class="loot-card ${ground ? (selected.has(n) ? "chosen" : "") : discarded.has(n) ? "left-behind" : "chosen"}" aria-pressed="${ground ? selected.has(n) : !discarded.has(n)}">${inventoryIcon(i.id)}<strong>${esc(name(i))}</strong><span>${ground ? (selected.has(n) ? "À prendre" : "Au sol") : discarded.has(n) ? "À laisser" : "Dans le sac"}</span></button>`;
  const render = () => {
    warnedUnarmed = false;
    layer.innerHTML = `<section class="modal loot-parchment" role="dialog" aria-label="Objets à récupérer"><h2>Une occasion de récupérer du matériel</h2><p>Choisissez ce que vous emportez avant de poursuivre.</p><div class="loot-columns">${exchange ? `<section data-loot-zone="bag"><h3>${esc(u.name)} · Votre sac</h3>${own.map((i, n) => card(i, n, false)).join("")}<small>${own.length - discarded.size + selected.size}/${INVENTORY_CAPACITY} objets</small></section>` : ""}<section data-loot-zone="ground"><h3>${exchange ? "À portée de main" : "Objets disponibles"}</h3>${items.map((i, n) => card(i, n, true)).join("")}</section></div>${exchange ? "<p>Glissez un objet sur votre sac ; déposez-le sur un objet transporté pour le remplacer. Les objets laissés au sol seront perdus.</p>" : ""}<p role="status"></p><footer><button data-loot-skip>Ne rien prendre</button><button data-loot-take class="primary">Prendre la sélection</button></footer></section>`;
    layer.querySelectorAll<HTMLElement>("[data-loot-card]").forEach((b) => {
      b.onclick = () => {
        const [kind, id] = b.dataset.lootCard!.split("-");
        const n = Number(id);
        const set = kind === "ground" ? selected : discarded;
        set.has(n) ? set.delete(n) : set.add(n);
        render();
      };
      b.ondragstart = (e) =>
        e.dataTransfer?.setData("text/plain", b.dataset.lootCard!);
    });
    layer.querySelectorAll<HTMLElement>("[data-loot-zone]").forEach((z) => {
      z.ondragover = (e) => e.preventDefault();
      z.ondrop = (e) => {
        e.preventDefault();
        const [kind, id] = (e.dataTransfer?.getData("text/plain") ?? "").split(
          "-",
        );
        const n = Number(id);
        if (!Number.isInteger(n)) return;
        const bag = z.dataset.lootZone === "bag";
        if (kind === "ground" && items[n]) {
          bag ? selected.add(n) : selected.delete(n);
          const target = (e.target as Element).closest<HTMLElement>(
            '[data-loot-card^="bag-"]',
          );
          if (bag && target)
            discarded.add(Number(target.dataset.lootCard!.split("-")[1]));
        } else if (kind === "bag" && own[n])
          bag ? discarded.delete(n) : discarded.add(n);
        render();
      };
    });
    const commit = (take: boolean) => {
      if (
        take &&
        own.length - discarded.size + selected.size > INVENTORY_CAPACITY
      ) {
        exchange = true;
        render();
        return;
      }
      const kept = own.filter((_, i) => !discarded.has(i));
      const taking = [...selected].map((i) => items[i]);
      const usable = (i: CampItem) =>
        isGearId(i.id) &&
        !isShieldItem(i.id) &&
        !i.broken &&
        gearCompatible(u, i.id);
      if (
        take &&
        own.some(usable) &&
        ![...kept, ...taking].some(usable) &&
        !warnedUnarmed
      ) {
        warnedUnarmed = true;
        layer.querySelector("[role=status]")!.textContent =
          "Cette unité n’aura plus d’arme. Confirmez pour laisser ces objets.";
        layer.querySelector("[data-loot-take]")!.textContent =
          "Confirmer sans arme";
        return;
      }
      try {
        exchangeCampLoot(
          s,
          take ? [...selected] : [],
          take ? [...discarded] : [],
          salvage,
        );
        layer.remove();
        done();
      } catch (e) {
        layer.querySelector("[role=status]")!.textContent = (
          e as Error
        ).message;
      }
    };
    layer.querySelector<HTMLButtonElement>("[data-loot-skip]")!.onclick = () =>
      commit(false);
    layer.querySelector<HTMLButtonElement>("[data-loot-take]")!.onclick = () =>
      commit(true);
  };
  render();
  layer.onclick = (e) => e.stopPropagation();
}
