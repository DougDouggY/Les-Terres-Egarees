import * as E from "../engine";
import type { Unit, Campaign } from "../game/types";
import { inventoryIcon } from "./item-icons";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function physicalItems(u: Unit) {
  return [
    ...u.equipment!.items.map((i) => ({
      id: i.key,
      kind: i.id,
      name: E.gearName(i, u),
      broken: !!i.broken,
    })),
    ...(u.campTorch
      ? [{ id: "torch", kind: "torch", name: "Torche", broken: false }]
      : []),
    ...Array.from({ length: u.potions }, (_, n) => ({
      id: n ? `bandages-${n + 1}` : "bandages",
      kind: "bandages",
      name: "Bandages",
      broken: false,
    })),
  ];
}
export function physicalInventory(
  u: Unit,
  selected: string | undefined,
  manage: boolean,
  campaign?: Campaign,
) {
  const g = u.equipment!,
    items = physicalItems(u),
    chosen =
      items.find((i) => i.id === selected) ??
      items.find((i) => i.id === g.hands[0]) ??
      items[0];
  const isEquipped = (key: string) =>
    g.hands.includes(key) && !g.items.find((i) => i.key === key)?.broken;
  let details = "<p>Aucun objet transporté.</p>";
  if (chosen?.kind === "bandages")
    details = `<h3>Bandages</h3><p>Rend ${E.rules.bandageHeal} PV à soi-même ou à un allié adjacent blessé.</p>${manage ? `<button class="character-use" data-action="heal" ${campaign && E.bandageTargets(campaign, u).length ? "" : "disabled"}>Utiliser</button>` : ""}`;
  else if (chosen?.kind === "torch")
    details = `<h3>Torche</h3><p>Vision +2 dans la brume une fois équipée.</p>${manage ? `<button data-action="camp-torch">${u.campTorchEquipped ? "Ranger" : "Équiper"}</button>` : ""}`;
  else if (chosen) {
    const i = g.items.find((i) => i.key === chosen.id)!,
      w = E.physicalWeapon(i.id),
      shield = E.isShieldItem(i.id),
      staff = E.isStaffItem(i.id),
      equipped = g.hands.includes(i.key),
      can = E.gearCompatible(u, i.id) && !i.broken;
    const description = shield
      ? i.broken
        ? "Bouclier brisé : aucune parade. Conservez-le jusqu’à son remplacement."
        : "Équipé, permet la parade."
      : staff
        ? (i.id === "druid_staff"
            ? "Permet de soigner selon les capacités de la classe."
            : "Permet les attaques magiques et les soins selon les capacités de la classe.") +
          " Attaquer et soigner usent le même bâton."
        : w?.effective
          ? `Efficace contre ${w.effective === "mounted" ? "les cavaliers" : w.effective === "flying" ? "les unités volantes" : "les unités en armure"}.`
          : "";
    const equipButton =
      !can || equipped
        ? ""
        : shield
          ? `<button data-action="gear-equip-1:${i.key}">Équiper</button>`
          : E.dualHands(u)
            ? `<button data-action="gear-equip-0:${i.key}">Équiper en arme principale</button><button data-action="gear-equip-1:${i.key}">Équiper en seconde arme</button>`
            : `<button data-action="gear-equip-0:${i.key}">Équiper</button>`;
    const buttons = !manage
      ? ""
      : `${equipButton}${equipped && shield ? `<button data-action="gear-stow-${i.key}">Ranger le bouclier</button>` : ""}<button data-action="gear-discard-${i.key}" ${E.canDiscardGear(u, i.key) ? "" : 'disabled title="Un autre bouclier est nécessaire avant de jeter celui-ci"'}>Jeter</button>`;
    details = `<h3>${esc(E.gearName(i, u))}</h3>${shield ? `<div class="character-item-values"><span>Parade</span><b>${!i.broken ? (u.parryPoints ?? 0) : 0}</b></div>` : w ? `<div class="character-item-values"><span>${w.category === "healing" ? "Soin" : "Puissance"}</span><b>${w.category === "healing" ? E.rules.healBase + u.strength : w.power}</b><span>Précision</span><b>${w.accuracy > 0 ? "+" : ""}${w.accuracy}</b></div>` : ""}<p>${esc(i.broken && !shield ? "Cet équipement est brisé et ne peut plus être utilisé." : description)}</p><div class="gear-actions">${buttons}</div>`;
  }
  return `<div class="character-item-list physical-inventory" style="--inventory-rows:${Math.max(4, items.length)}" role="group" aria-label="Objets transportés">${items.map((i) => `<button data-action="character-item-${i.id}" data-item-kind="${i.kind}" class="character-item ${isEquipped(i.id) ? "equipped-item" : ""} ${chosen?.id === i.id ? "selected" : ""}" data-equipped="${isEquipped(i.id)}" aria-pressed="${chosen?.id === i.id}"><span class="item-cursor">${isEquipped(i.id) ? "▸" : "·"}</span>${inventoryIcon(i.broken && E.isShieldItem(i.kind) ? `broken_${i.kind}` : i.kind)}<span>${esc(i.name)}${isEquipped(i.id) ? '<small class="gear-equipped-label">Équipé</small>' : ""}</span></button>`).join("")}${Array.from({ length: Math.max(0, 4 - items.length) }, () => '<div class="character-item empty-slot" aria-hidden="true">—</div>').join("")}</div><section class="character-item-details" aria-label="Détails de l’objet" aria-live="polite">${details}</section>`;
}
