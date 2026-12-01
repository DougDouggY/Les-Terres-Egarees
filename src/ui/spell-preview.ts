import { drawSummoning } from "./summoning-effect";
import { drawSpell, drawHealing, preloadEffects } from "./combat-effects";
import { createSandbox } from "../game/sandbox";
import { makeClassUnit } from "../game/units";
import { map, distance } from "../game/active-map";
import {
  healTarget,
  summon,
  summonCells,
  transformBear,
  improveAlly,
} from "../game/skills";
import { resolve, resolveArea, applyStrike } from "../game/combat";
import {
  warmSprites,
  drawResourceFrame,
  unitSpriteProfile,
} from "../sprites/resources";
const spells = [
  ["fire", "Boule de feu · Royaume", "sorcerer"],
  ["lightning", "Foudre · Vikings", "volva"],
  ["area", "Feu de zone · Archimage", "archmage"],
  ["heal", "Soins", "shaman"],
  ["summon", "Invocation", "necromancer"],
  ["bear", "Transformation en ours", "hamrammr"],
  ["buff", "Amélioration", "volva"],
] as const;
/** Isolated sandbox: ordinary spell rules and existing effects, no strike choreography. */
export function openSpellPreview(root: HTMLElement, back: () => void) {
  root.innerHTML = `<main class="spell-preview"><header><button data-spell-back>← Accueil</button><h1>Essai des sorts</h1></header><nav>${spells.map(([id, name]) => `<button data-spell="${id}">${name}</button>`).join("")}</nav><section><canvas width="1100" height="520" aria-label="Essai des effets magiques"></canvas><p data-spell-result role="status">Choisissez un sort.</p></section><footer><label>Vitesse <select data-spell-speed><option value="0.5">×0,5</option><option value="1" selected>×1</option><option value="2">×2</option></select></label><button data-spell-replay>Rejouer</button></footer></main>`;
  let disposed = false,
    token = 0,
    raf = 0,
    kind: (typeof spells)[number][0] = "fire";
  const canvas = root.querySelector("canvas")!,
    ctx = canvas.getContext("2d")!;
  const run = async (id: typeof kind) => {
    kind = id;
    const request = ++token;
    cancelAnimationFrame(raf);
    const cls = spells.find((s) => s[0] === id)![2];
    const s = createSandbox(46281);
    const cell = map.find(
      (c) => c.walk && map.some((t) => t.walk && distance(c, t) === 1),
    )!;
    const adjacent = map.find((c) => c.walk && distance(c, cell) === 1)!;
    const actor = makeClassUnit(
      "spell-caster",
      1,
      1,
      cls,
      "Lanceur",
      cell.x,
      cell.y,
    );
    const target = makeClassUnit(
      "spell-target",
      id === "fire" || id === "lightning" || id === "area" ? 0 : 1,
      1,
      "man_at_arms",
      "Cible",
      adjacent.x,
      adjacent.y,
    );
    target.hp = Math.max(1, target.maxHp - 12);
    s.units = [actor, target];
    s.common = { round: 1, index: 0, queue: [actor.id, target.id] };
    let result = "",
      extra: typeof actor | undefined;
    try {
      if (id === "heal") {
        const hp = target.hp;
        healTarget(s, actor, target);
        result = `Soins : ${hp} → ${target.hp} / ${target.maxHp} PV`;
      } else if (id === "summon") {
        const c = summonCells(s, actor)[0];
        if (!c) throw Error("Aucune case libre pour l’invocation.");
        extra = summon(s, actor, c.x, c.y);
        result = `Créature invoquée · ${extra.hp} PV · durée ${extra.summonTurns} activations`;
      } else if (id === "bear") {
        transformBear(s, actor);
        result = `Forme d’ours · ${actor.hp} PV · force ${actor.strength} · durée ${actor.bearTurns} activations`;
      } else if (id === "buff") {
        improveAlly(s, actor, target);
        result = `Défense +${target.buff?.defense} · ${target.buff?.turns} activations`;
      } else {
        if (id === "area") {
          const c = map.find(
            (c) =>
              c.walk &&
              distance(c, target) === 1 &&
              !s.units.some((u) => u.x === c.x && u.y === c.y),
          );
          if (c) {
            extra = makeClassUnit(
              "spell-area-target",
              0,
              1,
              "man_at_arms",
              "Seconde cible",
              c.x,
              c.y,
            );
            s.units.push(extra);
          }
        }
        const battle =
          id === "area"
            ? resolveArea(s, actor, target)
            : resolve(s, actor, target);
        for (const strike of battle.strikes) applyStrike(s, strike);
        const hits = battle.strikes.filter((x) => x.attacker === actor.id);
        result = `${hits.filter((x) => x.hit).length} touche(s) · ${hits.reduce((n, x) => n + x.damage, 0)} dégâts · cible ${target.hp} PV`;
      }
      await Promise.all([
        preloadEffects(),
        warmSprites(s.units, s.teamColors, ["idle"]),
      ]);
      if (disposed || request !== token) return;
      root.querySelector("[data-spell-result]")!.textContent = result;
      root
        .querySelectorAll<HTMLButtonElement>("[data-spell]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.spell === id)),
        );
      const speed = Number(
        root.querySelector<HTMLSelectElement>("[data-spell-speed]")!.value,
      );
      const start = performance.now();
      const draw = (now: number) => {
        if (disposed || request !== token) return;
        ctx.clearRect(0, 0, 1100, 520);
        const ground = ctx.createLinearGradient(0, 0, 0, 520);
        ground.addColorStop(0, "#11201d");
        ground.addColorStop(1, "#3e4b36");
        ctx.fillStyle = ground;
        ctx.fillRect(0, 0, 1100, 520);
        const pose = (u: typeof actor, x: number) =>
          drawResourceFrame(
            ctx,
            unitSpriteProfile(u),
            "idle",
            0,
            x - 90,
            205,
            180,
            215,
            false,
            u.owner === 0 ? "pink" : "blue",
          );
        const elapsed = (now - start) * speed;
        pose(actor, 260);
        pose(target, 820);
        if (extra) {
          if (id === "summon")
            drawSummoning(ctx, elapsed, 490, 420, 215, () => pose(extra!, 490));
          else pose(extra, id === "area" ? 680 : 490);
        }
        if (id === "heal" || id === "buff")
          drawHealing(ctx, elapsed, 820, 420, 220);
        else if (id === "area") {
          drawSpell(
            ctx,
            "fire",
            elapsed - 650,
            { x: 300, y: 300 },
            { x: 820, y: 300 },
            190,
          );
          if (extra)
            drawSpell(
              ctx,
              "fire",
              elapsed - 650,
              { x: 300, y: 300 },
              { x: 680, y: 300 },
              190,
            );
        } else if (id === "fire" || id === "lightning")
          drawSpell(
            ctx,
            id,
            elapsed - 650,
            { x: 300, y: 300 },
            { x: 820, y: 300 },
            190,
          );
        else if (id === "bear") drawHealing(ctx, elapsed, 260, 420, 220);
        if (elapsed < 2100) raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    } catch (e) {
      if (request === token)
        root.querySelector("[data-spell-result]")!.textContent = String(
          e instanceof Error ? e.message : e,
        );
    }
  };
  root.querySelector<HTMLButtonElement>("[data-spell-back]")!.onclick = () => {
    dispose();
    back();
  };
  root
    .querySelectorAll<HTMLButtonElement>("[data-spell]")
    .forEach(
      (b) => (b.onclick = () => void run(b.dataset.spell as typeof kind)),
    );
  root.querySelector<HTMLButtonElement>("[data-spell-replay]")!.onclick = () =>
    void run(kind);
  function dispose() {
    disposed = true;
    token++;
    cancelAnimationFrame(raf);
  }
  void run(kind);
  return dispose;
}
