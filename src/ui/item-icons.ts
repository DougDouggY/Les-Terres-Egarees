const atlas = new URL("../assets/ui/inventory-icons.png", import.meta.url).href;

/** Row-major atlas order. Equipment IDs, never just weapon categories. */
export const inventoryIconIds = [
  "sword",
  "axe",
  "lance",
  "bow",
  "crossbow",
  "sword_shield",
  "axe_shield",
  "lance_shield",
  "twin_axes",
  "twin_swords",
  "great_sword",
  "great_axe",
  "spell",
  "healing_focus",
  "bandages",
  "banner_lance",
  "rusty_sword",
  "training_axe",
  "training_sword",
  "training_lance",
  "claws",
] as const;
export const shieldIconIds = [
  "round_shield",
  "heater_shield",
  "broken_round_shield",
  "broken_heater_shield",
] as const;
export function inventoryIconPosition(id: string) {
  const shieldIndex = shieldIconIds.findIndex((key) => key === id);
  if (shieldIndex >= 0)
    return {
      x: (shieldIndex % 2) * 100,
      y: Math.floor(shieldIndex / 2) * 100,
      shield: true,
    };
  if (id === "claws" || id === "torch") return { x: 0, y: 0, standalone: true };
  const index = inventoryIconIds.findIndex((key) => key === id);
  return index < 0
    ? undefined
    : { x: (index % 5) * 25, y: (Math.floor(index / 5) * 100) / 3 };
}
export function inventoryIcon(
  id: string,
  shield: "round" | "heater" = "round",
  broken = false,
): string {
  const combined: Record<string, string> = {
    sword_shield: "sword",
    axe_shield: "axe",
    lance_shield: "lance",
  };
  if (combined[id])
    return `<span class="item-icon-combined" aria-hidden="true" data-item-icon="${id}">${inventoryIcon(combined[id])}${inventoryIcon(`${broken ? "broken_" : ""}${shield}_shield`)}</span>`;
  if (id === "druid_staff")
    return inventoryIcon("healing_focus").replace(
      'data-item-icon="healing_focus"',
      'data-item-icon="druid_staff"',
    );
  if (id === "sorcerer_staff")
    return inventoryIcon("spell").replace(
      'data-item-icon="spell"',
      'data-item-icon="sorcerer_staff"',
    );
  const pos = inventoryIconPosition(id);
  const image = pos?.shield
    ? new URL("../assets/ui/inventory-shields.png", import.meta.url).href
    : pos?.standalone
      ? id === "torch"
        ? new URL("../assets/ui/inventory-torch.png", import.meta.url).href
        : new URL("../assets/ui/inventory-claws.png", import.meta.url).href
      : atlas;
  return pos
    ? `<span class="item-icon${pos.shield ? " item-icon-shield" : pos.standalone ? " item-icon-standalone" : ""}" aria-hidden="true" data-item-icon="${id}" style="background-image:url('${image}');background-position:${pos.x}% ${pos.y}%"></span>`
    : '<span class="item-icon item-icon-unknown" aria-hidden="true">?</span>';
}
