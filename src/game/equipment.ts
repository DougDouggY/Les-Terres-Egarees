import { setGearHand } from "./gear";
import { hasShield } from "./progression";
import type { Campaign, Unit } from "./types";
import {
  activeWeapon,
  compatibleWeapon,
  syncWeapon,
  discoverUnit,
} from "./classes";
import { current } from "./campaign";
export function requireOwnTurn(s: Campaign, u: Unit) {
  if (
    s.phase !== "battle" ||
    s.scene ||
    u.hp <= 0 ||
    u.owner === 0 ||
    u.campAlly ||
    u.owner !== s.active ||
    current(s)?.id !== u.id
  )
    throw Error("Action réservée à l’activation de cette unité");
}
export function equipWeapon(s: Campaign, u: Unit, id: string) {
  requireOwnTurn(s, u);
  if (u.equipment) {
    const item = u.equipment.items.find(
      (i) =>
        i.key === id ||
        i.id ===
          (
            {
              axe_shield: "axe",
              sword_shield: "sword",
              lance_shield: "lance",
              twin_axes: "axe",
              twin_swords: "sword",
              spell: "sorcerer_staff",
              healing_focus: "druid_staff",
            } as Record<string, string>
          )[id] ||
        i.id === id,
    );
    if (!item) throw Error("Objet non transporté");
    setGearHand(u, item.key);
    discoverUnit(s, u, true);
    return;
  }
  if (
    !id.startsWith("spare-") &&
    (!u.carriedWeapons?.includes(id) || !compatibleWeapon(u, id))
  )
    throw Error("Arme incompatible ou non transportée");
  if (id.startsWith("spare-")) {
    const index = Number(id.slice(6)),
      item = u.spareWeapons?.[index];
    if (!item || !compatibleWeapon(u, item.id))
      throw Error("Arme incompatible ou non transportée");
    const uses = u.campWeaponUses?.[item.id] ?? 0;
    u.campWeaponUses ??= {};
    u.campWeaponUses[item.id] = item.uses;
    if (u.carriedWeapons?.includes(item.id))
      u.spareWeapons![index] = { id: item.id, uses };
    else {
      u.spareWeapons!.splice(index, 1);
      (u.carriedWeapons ??= []).push(item.id);
    }
    u.activeWeaponId = item.id;
    u.campUnarmed = false;
    syncWeapon(u);
    discoverUnit(s, u, true);
    return;
  }
  u.activeWeaponId = id;
  u.campUnarmed = false;
  syncWeapon(u);
  if (hasShield(u) && !u.parryPoints) u.parryPoints = 1;
  discoverUnit(s, u, true);
}
export function reloadWeapon(s: Campaign, u: Unit) {
  requireOwnTurn(s, u);
  if (!activeWeapon(u).reload || u.crossbowLoaded !== false)
    throw Error("Aucune arme à recharger");
  u.crossbowLoaded = true;
}

/** Each reserve copy keeps its own wear. A broken weapon never destroys its spare. */
export function breakCarriedWeapon(u: Unit, id: string) {
  const aliases =
    id === "spell" || id === "healing_focus"
      ? ["spell", "healing_focus"]
      : [id];
  u.carriedWeapons = (u.carriedWeapons ?? []).filter(
    (w) => !aliases.includes(w),
  );
  for (const key of aliases) if (u.campWeaponUses) delete u.campWeaponUses[key];
  const index = (u.spareWeapons ?? []).findIndex((w) => aliases.includes(w.id));
  if (index >= 0) {
    const spare = u.spareWeapons!.splice(index, 1)[0];
    u.carriedWeapons.push(spare.id);
    (u.campWeaponUses ??= {})[spare.id] = spare.uses;
  }
  const next = u.carriedWeapons.find((w) => compatibleWeapon(u, w));
  u.campUnarmed = !next;
  if (next) {
    u.activeWeaponId = next;
    syncWeapon(u);
  }
}
