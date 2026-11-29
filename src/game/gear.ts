import { conditionLabel } from "./gear-condition";
import { classes } from "../data/classes";
import { weaponCatalog, type WeaponDefinition } from "../data/weapons";
import type { Campaign, Unit } from "./types";
export type GearItem = {
  key: string;
  id: string;
  uses: number;
  broken?: boolean;
};
export type Gear = {
  version: 1;
  classId: string;
  serial: number;
  items: GearItem[];
  hands: [string | null, string | null];
  visual: string;
};
const shields = ["round_shield", "heater_shield"];
const combined: Record<string, string> = {
  axe_shield: "axe",
  sword_shield: "sword",
  lance_shield: "lance",
};
const twins: Record<string, string> = {
  twin_axes: "axe",
  twin_swords: "sword",
};
export const isShieldItem = (id: string) => shields.includes(id);
export const isStaffItem = (id: string) =>
  ["druid_staff", "sorcerer_staff"].includes(id);
export const isGearId = (id: string) =>
  !!weaponCatalog[id] || isShieldItem(id) || isStaffItem(id);
export const physicalWeapon = (id: string) =>
  weaponCatalog[
    id === "druid_staff"
      ? "healing_focus"
      : id === "sorcerer_staff"
        ? "spell"
        : id
  ];
const cls = (u: Unit) =>
  classes[
    u.classId ??
      (u.kind === "shield"
        ? "raider"
        : u.kind === "bow"
          ? "hunter"
          : u.kind === "crossbow"
            ? "crossbowman"
            : u.kind === "skeleton"
              ? "skeleton"
              : "man_at_arms")
  ];
export const dualHands = (u: Unit) => cls(u).starter.some((id) => !!twins[id]);
export function twoHanded(id: string) {
  return (
    isStaffItem(id) ||
    ["bow", "crossbow", "great_axe", "great_sword"].includes(id)
  );
}
export function gearName(
  item: Pick<GearItem, "id" | "broken"> & { uses?: number },
  u?: Unit,
) {
  const name =
    item.id === "round_shield"
      ? "Bouclier rond"
      : item.id === "heater_shield"
        ? "Écu"
        : item.id === "druid_staff"
          ? "Bâton de druide"
          : item.id === "sorcerer_staff"
            ? u?.gender === "female"
              ? "Bâton de sorcière"
              : "Bâton de sorcier"
            : (weaponCatalog[item.id]?.name ?? "Équipement");
  return (
    name +
    (item.broken || item.uses !== undefined
      ? ` (${conditionLabel(item.id, item.uses ?? 0, !!item.broken)})`
      : "")
  );
}
export function gearCompatible(u: Unit, id: string) {
  const c = cls(u),
    w = physicalWeapon(id);
  if (isShieldItem(id)) return c.starter.some((x) => x.includes("shield"));
  if (!w || !c.weapons.includes(w.category)) return false;
  if (dualHands(u) && !["sword", "axe"].includes(id)) return false;
  if (
    c.starter.some((id) => !!combined[id]) &&
    (twoHanded(id) || w.attacks > 1)
  )
    return false;
  if (c.id === "hamrammr") return id === "druid_staff";
  if (isStaffItem(id))
    return c.skills.includes("heal") || c.weapons.includes("magic");
  if (c.skills.includes("banner"))
    return u.bannerPlanted ? w.category === "sword" : id === "banner_lance";
  return !(c.stage === "recruit" && ["rare", "legendary"].includes(w.rarity));
}
function put(u: Unit, id: string, uses = 0, broken = false) {
  const g = u.equipment!;
  const item: GearItem = {
    key: `${u.id}-g${++g.serial}`,
    id,
    uses,
    ...(broken ? { broken: true } : {}),
  };
  g.items.push(item);
  return item;
}
export function gearHand(u: Unit, hand: number) {
  return u.equipment?.items.find((i) => i.key === u.equipment?.hands[hand]);
}
export function equippedShield(u: Unit) {
  return [gearHand(u, 0), gearHand(u, 1)].find(
    (i) => i && isShieldItem(i.id) && !i.broken,
  );
}
export function equippedStaff(u: Unit) {
  return [gearHand(u, 0), gearHand(u, 1)].find(
    (i) => i && isStaffItem(i.id) && !i.broken,
  );
}
export function gearAttackItem(u: Unit, index = 0) {
  if (!u.equipment || u.bearForm) return undefined;
  const first = gearHand(u, 0),
    second = gearHand(u, 1);
  if (index === 1)
    return second &&
      second.key !== first?.key &&
      !second.broken &&
      !isShieldItem(second.id)
      ? second
      : undefined;
  return first && !first.broken && !isShieldItem(first.id) ? first : undefined;
}
export function usableGearWeapons(u: Unit) {
  const a = gearAttackItem(u, 0),
    b = gearAttackItem(u, 1);
  return [a, b].filter((i): i is GearItem => !!i);
}
function virtualId(u: Unit, item: GearItem) {
  if (isStaffItem(item.id))
    return item.id === "druid_staff" ? "healing_focus" : "spell";
  if (dualHands(u) && ["axe", "sword"].includes(item.id))
    return item.id === "axe" ? "twin_axes" : "twin_swords";
  const w = physicalWeapon(item.id);
  if (
    cls(u).starter.some((id) => !!combined[id]) &&
    ["axe", "sword", "lance"].includes(w?.category)
  )
    return `${w.category}_shield`;
  // Reuse this class’s existing animation for a recovered weapon of the same category.
  return cls(u).starter.includes(item.id)
    ? item.id
    : (cls(u).starter.find(
        (id) => weaponCatalog[id]?.category === w?.category,
      ) ?? item.id);
}
export function gearWeaponProfile(u: Unit): WeaponDefinition | undefined {
  if (!u.equipment) return undefined;
  if (u.bearForm) return weaponCatalog.claws;
  const weapons = usableGearWeapons(u),
    item = weapons[0];
  if (!item)
    return (
      weaponCatalog[u.equipment.visual] ?? weaponCatalog[cls(u).starter[0]]
    );
  const id = virtualId(u, item),
    w = physicalWeapon(item.id),
    visual = weaponCatalog[id]?.visual ?? w.visual;
  return {
    ...w,
    id,
    visual,
    name: gearName(item, u),
    attacks: dualHands(u) ? weapons.length : 1,
  };
}
export function gearCanAttack(u: Unit) {
  return (
    !!u.bearForm ||
    usableGearWeapons(u).some(
      (i) => physicalWeapon(i.id)?.category !== "healing",
    )
  );
}
export function syncGear(u: Unit) {
  const g = u.equipment;
  if (!g) return;
  const weapons = usableGearWeapons(u),
    item = weapons[0];
  if (item) g.visual = virtualId(u, item);
  u.activeWeaponId = u.bearForm ? "claws" : g.visual;
  u.campUnarmed = !u.bearForm && !weapons.length;
  const shield = equippedShield(u);
  u.shieldBroken =
    !shield && g.items.some((i) => isShieldItem(i.id) && i.broken);
  u.shieldUses =
    shield?.uses ?? g.items.find((i) => isShieldItem(i.id))?.uses ?? 0;
  u.carriedWeapons = [
    ...new Set(
      g.items
        .filter((i) => !i.broken && !isShieldItem(i.id))
        .map((i) => virtualId(u, i)),
    ),
  ];
  u.spareWeapons = [];
  u.campWeaponUses = Object.fromEntries(
    g.items
      .filter((i) => !isShieldItem(i.id))
      .map((i) => [virtualId(u, i), i.uses]),
  );
  const w = gearWeaponProfile(u);
  if (w) {
    u.minRange = w.min;
    u.range =
      w.max +
      (cls(u).skills.includes("long_range") && w.category === "bow" ? 1 : 0);
  }
}
export function setGearHand(u: Unit, key: string, hand: 0 | 1 = 0) {
  const g = u.equipment!,
    i = g.items.find((i) => i.key === key);
  if (!i || i.broken || !gearCompatible(u, i.id))
    throw Error("Équipement incompatible ou brisé");
  if (isShieldItem(i.id)) {
    if (twoHanded(gearHand(u, 0)?.id ?? "")) g.hands = [null, null];
    g.hands[1] = key;
  } else if (twoHanded(i.id)) g.hands = [key, key];
  else {
    if (hand === 1 && !dualHands(u))
      throw Error("Cette classe ne manie pas deux armes");
    const other = gearHand(u, 1 - hand);
    if (other?.key === key || twoHanded(other?.id ?? ""))
      g.hands[1 - hand] = null;
    g.hands[hand] = key;
  }
  syncGear(u);
}
function clearGearHands(u: Unit, key: string) {
  const g = u.equipment!;
  g.hands = g.hands.map((k) => (k === key ? null : k)) as Gear["hands"];
}
export function availableGearWeapons(u: Unit) {
  return (u.equipment?.items ?? []).filter(
    (i) =>
      !i.broken &&
      !isShieldItem(i.id) &&
      !!physicalWeapon(i.id) &&
      gearCompatible(u, i.id),
  );
}
export function ensureGearWeapon(u: Unit) {
  if (!u.equipment || u.bearForm || usableGearWeapons(u).length) return;
  const next = availableGearWeapons(u)[0];
  if (next) setGearHand(u, next.key, 0);
}
export function stowGear(u: Unit, key: string) {
  const item = u.equipment?.items.find((i) => i.key === key);
  if (!item) throw Error("Objet non transporté");
  if (!isShieldItem(item.id) && !item.broken)
    throw Error(
      "Une arme doit rester équipée. Équipez une autre arme pour la remplacer.",
    );
  clearGearHands(u, key);
  ensureGearWeapon(u);
  syncGear(u);
}
export function discardNeedsUnarmedConfirmation(u: Unit, key: string) {
  const weapons = availableGearWeapons(u);
  return (
    weapons.some((i) => i.key === key) && !weapons.some((i) => i.key !== key)
  );
}
export function canDiscardGear(u: Unit, key: string) {
  const g = u.equipment!,
    i = g.items.find((i) => i.key === key);
  return (
    !!i &&
    (!i.broken ||
      !isShieldItem(i.id) ||
      g.items.filter((j) => isShieldItem(j.id)).length > 1)
  );
}
export function discardGear(u: Unit, key: string, confirmUnarmed = false) {
  if (!canDiscardGear(u, key))
    throw Error("Conservez ce bouclier brisé jusqu’à son remplacement");
  if (discardNeedsUnarmedConfirmation(u, key) && !confirmUnarmed)
    throw Error("Confirmez : cette unité n’aura plus d’arme utilisable.");
  clearGearHands(u, key);
  u.equipment!.items = u.equipment!.items.filter((i) => i.key !== key);
  ensureGearWeapon(u);
  syncGear(u);
}
export function addGearItem(
  u: Unit,
  item: { id: string; uses?: number; broken?: boolean },
) {
  if (!isGearId(item.id) || combined[item.id] || twins[item.id])
    throw Error("Objet physique invalide");
  const i = put(u, item.id, item.uses ?? 0, !!item.broken);
  if (!i.broken && gearCompatible(u, i.id)) {
    if (
      isShieldItem(i.id) &&
      !equippedShield(u) &&
      !twoHanded(gearHand(u, 0)?.id ?? "")
    )
      setGearHand(u, i.key, 1);
    else if (!isShieldItem(i.id) && !usableGearWeapons(u).length)
      setGearHand(u, i.key, 0);
  }
  syncGear(u);
  return i;
}
export function migrateGear(u: Unit) {
  if (u.equipment) return;
  const c = cls(u),
    active = u.activeWeaponId ?? c.starter[0],
    old = [...(u.carriedWeapons ?? c.starter)],
    reserves = [...(u.spareWeapons ?? [])];
  u.equipment = {
    version: 1,
    classId: c.id,
    serial: 0,
    items: [],
    hands: [null, null],
    visual: active,
  };
  let shield = false,
    staff = false;
  const shieldId = c.faction === "north" ? "round_shield" : "heater_shield";
  const staffId = old.includes("spell") ? "sorcerer_staff" : "druid_staff";
  const add = (id: string, uses: number, spare = false) => {
    if (id === "claws") return;
    if (combined[id]) {
      put(u, combined[id], uses);
      if (!shield || spare) {
        put(u, shieldId, u.shieldUses ?? 0, !!u.shieldBroken);
        shield = true;
      }
    } else if (twins[id]) {
      put(u, twins[id], uses);
      put(u, twins[id], uses);
    } else if (["spell", "healing_focus"].includes(id)) {
      if (!staff || spare)
        put(
          u,
          staffId,
          Math.max(
            uses,
            u.campWeaponUses?.spell ?? 0,
            u.campWeaponUses?.healing_focus ?? 0,
          ),
        );
      staff = true;
    } else if (isGearId(id)) put(u, id, uses);
  };
  for (const id of old) add(id, u.campWeaponUses?.[id] ?? 0);
  for (const i of reserves) add(i.id, i.uses, true);
  if (!shield && c.starter.some((id) => !!combined[id]))
    put(u, shieldId, u.shieldUses ?? 0, !!u.shieldBroken);
  const primary =
    u.equipment.items.find(
      (i) =>
        !i.broken &&
        !isShieldItem(i.id) &&
        gearCompatible(u, i.id) &&
        virtualId(u, i) === active,
    ) ??
    u.equipment.items.find(
      (i) => !i.broken && !isShieldItem(i.id) && gearCompatible(u, i.id),
    );
  if (primary) {
    setGearHand(u, primary.key);
    if (dualHands(u)) {
      const second = u.equipment.items.find(
        (i) => i.key !== primary.key && !i.broken && i.id === primary.id,
      );
      if (second) setGearHand(u, second.key, 1);
    }
  }
  const off = u.equipment.items.find((i) => isShieldItem(i.id));
  if (off && !twoHanded(primary?.id ?? "")) u.equipment.hands[1] = off.key;
  syncGear(u);
}
export function refreshGearClass(u: Unit) {
  if (!u.equipment || u.equipment.classId === cls(u).id) return;
  const old = u.equipment;
  delete u.equipment;
  migrateGear(u);
  const fresh = u.equipment!;
  u.equipment = old;
  old.classId = cls(u).id;
  const needed: Record<string, number> = {};
  for (const i of fresh.items) {
    needed[i.id] = (needed[i.id] ?? 0) + 1;
    if (
      old.items.filter((j) => j.id === i.id && !j.broken).length < needed[i.id]
    )
      put(u, i.id, 0);
  }
  const previous = old.hands[0],
    preferred = fresh.items.find((i) => i.key === fresh.hands[0])?.id;
  const keep = ["huscarl", "clan_healer"].includes(cls(u).id)
    ? old.items.find(
        (i) => i.key === previous && !i.broken && gearCompatible(u, i.id),
      )
    : undefined;
  old.hands = [null, null];
  const first =
    keep ??
    old.items.find(
      (i) => i.id === preferred && !i.broken && gearCompatible(u, i.id),
    ) ??
    old.items.find(
      (i) => !i.broken && !isShieldItem(i.id) && gearCompatible(u, i.id),
    );
  if (first) {
    setGearHand(u, first.key);
    if (dualHands(u)) {
      const second = old.items.find(
        (i) => i.key !== first.key && !i.broken && i.id === first.id,
      );
      if (second) setGearHand(u, second.key, 1);
    }
  }
  const shield = old.items.find((i) => isShieldItem(i.id) && !i.broken);
  if (shield && !twoHanded(first?.id ?? "")) setGearHand(u, shield.key, 1);
  syncGear(u);
}
export function physicalLoot(
  items: {
    id: string;
    uses?: number;
    broken?: boolean;
    shieldUses?: number;
    shieldBroken?: boolean;
  }[],
  source?: Unit,
) {
  const staff = items.some((i) => i.id === "spell")
    ? "sorcerer_staff"
    : "druid_staff";
  let seenStaff = false;
  return items.flatMap((item) => {
    if (combined[item.id])
      return [
        { id: combined[item.id], uses: item.uses ?? 0 },
        {
          id:
            source && cls(source).faction === "north"
              ? "round_shield"
              : "heater_shield",
          uses: item.shieldUses ?? 0,
          broken: !!item.shieldBroken,
        },
      ];
    if (twins[item.id])
      return [
        { id: twins[item.id], uses: item.uses ?? 0 },
        { id: twins[item.id], uses: item.uses ?? 0 },
      ];
    if (["spell", "healing_focus"].includes(item.id)) {
      if (seenStaff) return [];
      seenStaff = true;
      return [
        {
          id: staff,
          uses: Math.max(
            ...items
              .filter((i) => ["spell", "healing_focus"].includes(i.id))
              .map((i) => i.uses ?? 0),
          ),
        },
      ];
    }
    return [item];
  });
}

export function upgradeCampaignEquipment(s: Campaign) {
  s.equipmentVersion = 1;
  for (const u of s.units) {
    migrateGear(u);
    refreshGearClass(u);
    ensureGearWeapon(u);
  }
  for (const p of [
    ...(s.equipmentSalvage ?? []),
    ...(s.campBattle?.salvage ?? []),
  ])
    p.items = physicalLoot(
      p.items,
      s.units.find((u) => u.id === p.enemy),
    );
  if (s.campBattle?.visit)
    s.campBattle.visit.items = physicalLoot(s.campBattle.visit.items);
}
export type GearWear = {
  unit: string;
  key: string;
  before: number;
  after: number;
  broken: boolean;
};
export function applyGearWear(u: Unit, w: GearWear) {
  const i = u.equipment?.items.find((i) => i.key === w.key);
  if (!i) return;
  i.uses = w.after;
  i.broken = w.broken;
  syncGear(u);
}
export function validateGear(u: Unit) {
  const g = u.equipment;
  if (!g) return;
  if (
    g.version !== 1 ||
    !classes[g.classId] ||
    !Array.isArray(g.items) ||
    g.items.length > 100 ||
    !Array.isArray(g.hands) ||
    g.hands.length !== 2 ||
    !Number.isInteger(g.serial) ||
    g.serial < 0 ||
    !weaponCatalog[g.visual]
  )
    throw Error("Équipement sauvegardé invalide");
  const keys = new Set<string>();
  for (const i of g.items) {
    if (
      !i ||
      typeof i.key !== "string" ||
      keys.has(i.key) ||
      !isGearId(i.id) ||
      combined[i.id] ||
      twins[i.id] ||
      !Number.isInteger(i.uses) ||
      i.uses < 0 ||
      i.uses > 71 ||
      (i.broken !== undefined && typeof i.broken !== "boolean")
    )
      throw Error("Objet sauvegardé invalide");
    keys.add(i.key);
  }
  if (g.hands.some((k) => k !== null && !keys.has(k)))
    throw Error("Main sauvegardée invalide");
  const a = gearHand(u, 0),
    b = gearHand(u, 1);
  if (a?.key === b?.key && a && !twoHanded(a.id))
    throw Error("Un même objet ne peut occuper deux mains");
  if (
    (a && isShieldItem(a.id)) ||
    (b && !isShieldItem(b.id) && b.key !== a?.key && !dualHands(u)) ||
    (a && twoHanded(a.id) && b?.key !== a.key) ||
    (b && twoHanded(b.id) && a?.key !== b.key)
  )
    throw Error("Association de mains invalide");
}
export function starterEquipmentLabel(classId: string, gender?: string) {
  const c = classes[classId],
    ids = c.starter;
  if (ids.some((id) => !!combined[id]))
    return `${ids
      .map((id) => gearName({ id: combined[id] ?? id }))
      .filter((n, i, a) => a.indexOf(n) === i)
      .join(" / ")} · ${c.faction === "north" ? "Bouclier rond" : "Écu"}`;
  return [
    ...new Set(
      ids.flatMap((id) =>
        twins[id]
          ? [`${gearName({ id: twins[id] })} ×2`]
          : [
              gearName(
                {
                  id:
                    id === "spell"
                      ? "sorcerer_staff"
                      : id === "healing_focus"
                        ? ids.includes("spell")
                          ? "sorcerer_staff"
                          : "druid_staff"
                        : id,
                },
                { gender } as Unit,
              ),
            ],
      ),
    ),
  ].join(" · ");
}
