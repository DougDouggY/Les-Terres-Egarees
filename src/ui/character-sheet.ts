import { physicalItems, physicalInventory } from "./gear-inventory";
import { inventoryIcon } from "./item-icons";
import { unitPortrait } from "../game/portraits";
import { portraitMarkup } from "./portraits";
import * as E from "../engine";
import type { Unit } from "../game/types";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const stories: Record<string, string> = {
  Astrid:
    "Chasseuse du clan, elle sait lire les traces que les autres ne remarquent pas.",
  Solveig:
    "Les remèdes du clan passent entre ses mains. Elle veille discrètement sur ses compagnons.",
  Bryn: "Habitué aux traversées difficiles, il préfère tenir sa place auprès des siens.",
  Runa: "Vive et attentive, elle compte sur son adresse pour revenir des expéditions.",
  Håkon:
    "Guerrier du Nord, il avance avec la détermination de ceux qui protègent leur clan.",
  Gaspard:
    "Arbalétrier de la compagnie, il préfère prendre le temps de viser juste.",
  Armand:
    "Lancier de la compagnie, il veille à garder la ligne auprès de ses compagnons.",
  Ysilde:
    "Homme d’armes de la compagnie, cette combattante oppose sa garde aux dangers du chemin.",
  Amaury:
    "Épéiste de la compagnie, il fait confiance à son adresse et à sa lame.",
  Maëlys:
    "Sorcière rencontrée près du sanctuaire, elle connaît les chemins de ces terres.",
  Géraud: "Écuyer de Valdren, il apprend encore le métier des armes.",
};
const classTexts: Record<string, string> = {
  man_at_arms:
    "Combattant protégé par son armure et son bouclier, solide au premier rang.",
  spearman:
    "Combattant à la lance, utile pour tenir une position et affronter les cavaliers.",
  crossbowman: "Tireur à l’arbalète, dangereux contre les cibles à distance.",
  swordsman: "Épéiste agile qui privilégie la vitesse et la précision.",
  raider: "Guerrier à la hache et au bouclier, capable de tenir la ligne.",
  north_warrior: "Guerrier à la hache qui privilégie la force de ses frappes.",
  nordic_blade: "Combattant vif qui mise sur son adresse et sa rapidité.",
  hunter: "Archer qui tire parti de la distance et du terrain.",
  shaman: "Soigneur du clan, il soutient ses compagnons avec sa magie.",
  sorcerer:
    "Mage capable de lancer une magie offensive et de soigner ses alliés.",
  volva: "Mage du Nord qui associe magie offensive, soins et soutien.",
  hamrammr: "Soigneur capable de prendre une forme animale pour combattre.",
  squire:
    "Apprenti encore peu aguerri, qui progresse par l’expérience du combat.",
  young_viking:
    "Jeune combattant qui apprend à manier les armes au fil des expéditions.",
};
const tip = (text: string, body: string) =>
  `<span class="character-tip" tabindex="0" data-character-tip="${esc(text)}">${body}</span>`;
export function biography(u: Unit, campaign?: E.Campaign) {
  if(u.id.startsWith("c2-recruit-")) return u.classId === "young_viking" ? "Jeune Viking libéré du camp, il apprend encore le métier des armes." : "Libéré du camp du Royaume, ce volontaire souhaite prendre part à la lutte.";
  if (u.id === "geraud")
    return u.owner === 0
      ? "Écuyer de Valdren, il apprend encore le métier des armes."
      : "Ancien écuyer de Valdren, il apprend encore le maniement des armes. Il se souvient des tempêtes rouges et croit toujours à leur existence.";
  if (u.id === "story-witch") {
    if (campaign?.forestChapter?.completed.includes("c1-cave"))
      return "Sorcière étudiant les tempêtes rouges, elle combat l’oubli grâce à ses notes. Sa sœur est prisonnière du Royaume.";
    if (campaign?.chapter2?.completed.includes("c2-cave"))
      return "Sorcière arrivée avec sa sœur il y a six mois. Elle cherche à la retrouver et à la libérer des mains du Royaume.";
    if (campaign?.chapter1?.witchNamed || campaign?.forestChapter)
      return "Sorcière qui enquête sur les tempêtes rouges et cherche un moyen de quitter ces terres.";
    return "Une sorcière rencontrée près du sanctuaire, qui semble en savoir davantage sur ces terres.";
  }

  return (
    (Object.hasOwn(stories, u.name) ? stories[u.name] : undefined) ??
    (u.leader
      ? "À la tête de son groupe, cette personne veille sur ses compagnons."
      : u.owner
        ? "Membre de la compagnie, ce combattant partage les dangers de l’expédition."
        : "Soldat de cette troupe, dont le parcours demeure inconnu.")
  );
}
/** A faction replaces only a generic designation, never a personal name. */
export function characterHeading(u: Unit) {
  const c = E.unitClass(u);
  const legacyCharacter =
    /^p[12][abc]$/.test(u.id) ||
    u.id === "geraud" ||
    u.id === "story-witch" ||
    u.statRole === "principal" ||
    u.statRole === "recruitable";
  const genericDesignation =
    [c.name, c.femaleName, E.names[u.kind]].includes(u.name) ||
    /^(?:Squelette|Archer squelette|Porte-lame déchu|Capitaine de Valdren|Écorcheur)/i.test(
      u.name,
    );
  const named = u.hasPersonalName ?? (legacyCharacter || !genericDesignation);
  if (named) return u.name;
  return (
    u.factionLabel ??
    (c.faction === "enemy"
      ? "Sans-repos"
      : c.faction === "knight"
        ? "Valdren"
        : "Écorcheurs")
  );
}
export function classDescription(u: Unit) {
  const c = E.unitClass(u);
  return (
    classTexts[c.id] ??
    `${E.className(u)} : ${c.mounted ? "combattant monté" : "combattant"} utilisant ${c.weapons.map((w) => E.categoryNames[w].toLowerCase()).join(" et ")}.`
  );
}
export type CharacterTab = "inventory" | "stats";
export function characterItems(u: Unit) {
  if (u.equipment) return physicalItems(u);
  return [
    ...(u.carriedWeapons ?? []).map((id) => ({
      id,
      name:
        (E.weaponCatalog[id]?.name ?? "Objet inconnu") +
        (u.shieldBroken && E.weaponCatalog[id]?.visual.includes("shield")
          ? " · bouclier brisé"
          : ""),
    })),
    ...(u.spareWeapons ?? []).map((item, index) => ({
      id: `spare-${index}`,
      name: E.weaponCatalog[item.id]?.name ?? "Arme",
    })),
    ...(u.campTorch ? [{ id: "torch", name: "Torche" }] : []),
    ...Array.from({ length: u.potions }, (_, i) => ({
      id: i === 0 ? "bandages" : `bandages-${i + 1}`,
      name: "Bandages",
    })),
  ];
}
export function characterPage(
  u: Unit,
  tab: CharacterTab,
  itemId?: string,
  canManage = false,
  campaign?: E.Campaign,
) {
  const items = characterItems(u),
    chosen =
      items.find((i) => i.id === itemId) ??
      items.find((i) => i.id === u.activeWeaponId) ??
      items[0];
  const header = `<header class="character-page-title"><button data-action="character-tab" aria-label="Onglet précédent">‹</button><h2>${tab === "inventory" ? "Inventaire" : "Statistiques"}</h2><button data-action="character-tab" aria-label="Onglet suivant">›</button></header>`;
  if (tab === "stats") {
    // A readable visual scale, independent of the engine’s safety caps.
    const stats: [string, number, number, string][] = [
      [
        E.powerLabel(u) === "Puissance" ? "PUIS" : "FOR",
        u.strength,
        30,
        "Force ou puissance : augmente les dégâts et la puissance des soins.",
      ],
      ["DEF", u.defense, 30, "Défense : réduit les dégâts physiques reçus."],
      [
        "AGI",
        E.effectiveAgility(u),
        30,
        "Agilité : aide à esquiver et à enchaîner les attaques.",
      ],
      [
        "INIT",
        E.effectiveInitiative(u),
        30,
        "Initiative : détermine l’ordre de passage.",
      ],
      ["PRÉC", u.accuracy, 100, "Précision : améliore les chances de toucher."],
      [
        "MVT",
        E.effectiveMove(u),
        10,
        "Mouvement : distance parcourue selon le terrain.",
      ],
    ];
    stats.push([
      "VUE",
      u.vision,
      10,
      "Vision : permet de repérer les alentours dans le brouillard.",
    ]);
    if (E.hasShield(u) || u.parryPoints)
      stats.push([
        "PAR",
        E.hasShield(u) ? (u.parryPoints ?? 0) : 0,
        E.parryMaximum(u),
        "Parade : augmente les chances de bloquer avec le bouclier.",
      ]);
    const primary = stats.filter(
      ([label]) => !["PRÉC", "MVT", "VUE", "PAR"].includes(label),
    );
    const secondary = stats.filter(([label]) =>
      ["PRÉC", "MVT", "VUE", "PAR"].includes(label),
    );
    return (
      header +
      `<div class="character-statistics liquid-statistics"><div class="character-primary-stats">${primary.map(([label, value, max, help]) => `<div class="character-primary-stat"><div class="character-stat-meter" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="${Math.max(max, value)}" aria-valuenow="${value}"><i style="--stat-fill:${Math.max(0, Math.min(100, (value / max) * 100))}%;height:${Math.max(0, Math.min(100, (value / max) * 100))}%"></i><b>${value}</b></div>${tip(help, esc(label))}</div>`).join("")}</div><div class="character-secondary-stats">${secondary.map(([label, value, , help]) => `<div>${tip(help, esc(label))}<strong class="character-stat-number">${value}</strong></div>`).join("")}</div></div>`
    );
  }
  if (u.equipment)
    return header + physicalInventory(u, itemId, canManage, campaign);
  let details = '<p class="character-empty">Aucun objet transporté.</p>';
  if (chosen) {
    if (chosen.id === "bandages" || chosen.id.startsWith("bandages-"))
      details = `<h3>Bandages</h3><p>Rend ${E.rules.bandageHeal} PV.</p>${canManage ? `<button class="character-use" data-action="heal" ${(campaign ? E.bandageTargets(campaign, u).length > 0 : u.hp < u.maxHp) ? "" : "disabled"}>Utiliser</button>` : ""}`;
    else if (chosen.id === "torch")
      details = `<h3>Torche</h3><p>Équipée : augmente la vision de 2 cases dans la brume.</p>${canManage ? `<button class="character-use" data-action="camp-torch">${u.campTorchEquipped ? "Ranger" : "Équiper"}</button>` : ""}`;
    else {
      const weaponId = chosen.id.startsWith("spare-")
        ? (u.spareWeapons?.[Number(chosen.id.slice(6))]?.id ?? chosen.id)
        : chosen.id;
      const w = E.weaponCatalog[weaponId];
      const values =
        w.category === "healing"
          ? `<div><span>Soin</span><b>${E.rules.healBase + u.strength} PV</b></div>`
          : `<div><span>Dégâts</span><b>${w.power}</b></div><div>${tip("Bonus de précision apporté par cette arme.", "Précision")}<b>${w.accuracy > 0 ? "+" : ""}${w.accuracy}</b></div>`;
      const shield = w.visual.includes("shield");
      const special = [
        w.effective
          ? `Efficace contre ${w.effective === "mounted" ? "les cavaliers" : w.effective === "flying" ? "les unités volantes" : "les unités en armure"}.`
          : "",
        w.attacks > 1 ? "Deux frappes avec deux armes." : "",
      ]
        .filter(Boolean)
        .join(" ");
      details = `<h3>${esc(w.name)}</h3><div class="character-item-values">${values}${shield ? `<div><span>Parade</span><b>${E.hasShield(u) ? (u.parryPoints ?? 0) : 0}</b></div>` : ""}${w.agilityPenalty ? `<div><span>Agilité</span><b>−${w.agilityPenalty}</b></div>` : ""}</div>${special ? `<p>${special}</p>` : ""}${canManage && chosen.id !== u.activeWeaponId && E.compatibleWeapon(u, weaponId) && !(w.category === "healing" && E.unitClass(u).weapons.includes("magic")) ? `<button class="character-use" data-action="equip-${esc(chosen.id)}">Prendre en main</button>` : ""}`;
    }
  }
  return (
    header +
    `<div class="character-item-list" role="group" aria-label="Objets transportés">${items.map((item) => `<button data-action="character-item-${esc(item.id)}" class="character-item ${chosen?.id === item.id ? "selected" : ""}" aria-pressed="${chosen?.id === item.id}"><span class="item-cursor" aria-hidden="true">${item.id === u.activeWeaponId ? "▸" : "·"}</span>${inventoryIcon(item.id.startsWith("bandages") ? "bandages" : item.id.startsWith("spare-") ? (u.spareWeapons?.[Number(item.id.slice(6))]?.id ?? item.id) : item.id, E.unitClass(u).faction === "north" ? "round" : "heater", !!u.shieldBroken)}<span>${esc(item.name)}</span></button>`).join("")}${Array.from({ length: Math.max(0, E.INVENTORY_CAPACITY - items.length) }, () => `<div class="character-item empty-slot" aria-hidden="true"><span>—</span></div>`).join("")}</div><section class="character-item-details" aria-label="Détails de l’objet" aria-live="polite">${details}</section>`
  );
}
export function characterSheet(
  u: Unit,
  canManage = false,
  campaign?: E.Campaign,
  tab: CharacterTab = "inventory",
) {
  const playable = u.owner !== 0 && u.statRole !== "ordinary";
  return `<div class="character-sheet" data-character-unit="${esc(u.id)}" data-character-tab="${tab}"><aside class="character-profile"><div class="character-portrait-slot">${portraitMarkup(unitPortrait(campaign, u), u.name, false, E.colorForUnit(campaign?.teamColors ?? E.defaultTeamColors, u))}</div><h2>${tip(biography(u, campaign), esc(characterHeading(u)))}</h2><p class="character-class">${tip(classDescription(u), esc(E.className(u) + (E.unitClass(u).id === "man_at_arms" && u.gender === "female" ? " · Femme" : "")))}</p><dl><div><dt>NIV</dt><dd>${u.level}</dd></div>${playable ? `<div><dt>EXP</dt><dd>${String(u.xp).padStart(2, "0")}</dd></div>` : ""}<div class="character-health"><dt>PV</dt><dd>${u.hp}<small>/${u.maxHp}</small></dd></div></dl></aside><section class="character-pages">${characterPage(u, tab, undefined, canManage, campaign)}</section></div>`;
}
