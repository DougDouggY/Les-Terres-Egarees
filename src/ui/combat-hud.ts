import vitalityFrame from "../assets/ui/vitality-frame.webp?url";
import { vitalityState } from "./vitality-state";
import { weaponAdvantageMarkup } from "./weapon-advantage";
export type CombatHudUnit = {
  id: string;
  name: string;
  weapon: string;
  hp: number;
  maxHp: number;
  hit: number | null;
  damage: number | null;
  crit?: number | null;
  advantage?: number;
  color: readonly number[];
};
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
/** Shared compact combat frame: names above the field, weapon/stats/HP below it. */
export function combatHud(units: [CombatHudUnit, CombatHudUnit]) {
  const color = (u: CombatHudUnit) => `--duel-team:${u.color.join(",")}`;
  return `<div class="duel-nameplates">${units.map((u) => `<strong style="${color(u)}">${esc(u.name)}</strong>`).join("")}</div><div class="duel-panels">${units.map((u, i) => `<section class="duel-panel" style="${color(u)}"><div class="duel-weapon"><strong>${esc(u.weapon)}${weaponAdvantageMarkup(u.advantage ?? 0)}</strong><dl class="duel-metrics"><div><dt>PRÉC</dt><dd id="hit-${esc(u.id)}">${u.hit === null ? "—" : u.hit + "%"}</dd></div><div><dt>DÉG</dt><dd id="damage-${esc(u.id)}">${u.damage ?? "—"}</dd></div><div><dt>CRIT</dt><dd>${u.crit === null || u.crit === undefined ? "—" : u.crit + "%"}</dd></div></dl></div><div class="duel-life"><b id="value-${esc(u.id)}" data-combat-value="${i}">${u.hp} / ${u.maxHp} PV</b><div class="bar hp duel-hp etched-vitality" data-life-state="${vitalityState(u.hp, u.maxHp)}"><div class="life-channel"><i id="hp-${esc(u.id)}" data-combat-hp="${i}" style="width:${Math.min(100, Math.max(0, (u.hp / Math.max(1, u.maxHp)) * 100))}%"></i></div><svg class="vitality-art" viewBox="72 426 1400 188" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><image href="${vitalityFrame}" width="1536" height="1024"/></svg></div></div></section>`).join("")}</div>`;
}
