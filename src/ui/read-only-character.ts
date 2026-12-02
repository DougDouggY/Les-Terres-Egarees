import type { Campaign, Unit } from "../game/types";
import {
  characterSheet,
  characterPage,
  type CharacterTab,
} from "./character-sheet";
/** Reuse the normal sheet without permitting equipment or combat actions. */
export function openReadOnlyCharacter(
  host: HTMLElement,
  s: Campaign,
  u: Unit,
  choice?: { label: string; choose: () => void },
) {
  const layer = document.createElement("div");
  layer.className = "modal-back inspection-sheet";
  let tab: CharacterTab = "stats";
  let item: string | undefined;
  layer.innerHTML = `<section class="modal sheet character-modal"><button data-inspect-close class="close-unit" aria-label="Fermer le personnage">×</button>${characterSheet(u, false, s, tab)}${choice ? '<button data-inspect-choose class="primary"></button>' : ""}</section>`;
  if (choice) {
    const b = layer.querySelector<HTMLButtonElement>("[data-inspect-choose]")!;
    b.textContent = choice.label;
    b.onclick = () => {
      layer.remove();
      choice.choose();
    };
  }
  layer.addEventListener("click", (e) => {
    e.stopPropagation();
    const target = (e.target as Element).closest<HTMLElement>(
      "[data-action],[data-inspect-close]",
    );
    if (e.target === layer || target?.hasAttribute("data-inspect-close")) {
      layer.remove();
      return;
    }
    const action = target?.dataset.action;
    if (!action) return;
    if (action === "character-tab")
      tab = tab === "stats" ? "inventory" : "stats";
    else if (action.startsWith("character-item-"))
      item = action.slice("character-item-".length);
    else return;
    const root = layer.querySelector<HTMLElement>(".character-sheet")!;
    root.dataset.characterTab = tab;
    root.querySelector(".character-pages")!.innerHTML = characterPage(
      u,
      tab,
      item,
      false,
      s,
    );
  });
  host.append(layer);
  return () => layer.remove();
}
