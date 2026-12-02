import type { Campaign, Unit } from "../game/types";
import type { PostludeIntent } from "../game/alliance-postlude";
import { allianceCastleName } from "../game/alliance-postlude";
import { prepareCampBattleLayer } from "./camp-battle-renderer";
import {
  drawResourceFrame,
  unitSpriteProfile,
  warmSprites,
} from "../sprites/resources";
import { colorForUnit, teamPalette } from "../game/team-colors";
import { unitClass } from "../game/classes";
import { ensurePortraits } from "../game/portraits";
import { openReadOnlyCharacter } from "./read-only-character";
import wolf from "../assets/ui/lobby-pawns/wolf.png?url";
import bear from "../assets/ui/lobby-pawns/bear.png?url";
import "./alliance-postlude.css";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
let localChooser: 1 | 2 = 1;
export function renderAlliancePostlude(
  root: HTMLElement,
  s: Campaign,
  own: 1 | 2 | undefined,
  send: (owner: 1 | 2, intent: PostludeIntent) => void,
  onSave?: () => void,
) {
  const p = s.alliancePostlude!,
    stage = p.stage;
  const plant =
    stage === "standards" &&
    root
      .querySelector(".alliance-postlude")
      ?.getAttribute("data-postlude-stage") !== "standards";
  let disposed = false,
    frame = 0,
    selectedOwner: 1 | 2 = own ?? localChooser,
    hovered: string | undefined;
  const color =
    teamPalette[
      colorForUnit(s.teamColors, { owner: 1, campAlly: true })
    ].rgb.join(",");
  const originalArmy = s.units.filter(
    (u) =>
      u.owner !== 0 &&
      u.hp > 0 &&
      !u.campAlly &&
      !u.summonedBy &&
      !p.candidates.some((t) => t.id === u.id),
  );
  const staged = p.candidates.map((unit, i) => ({
    unit,
    x: 1 + i,
    y: 18,
    candidate: true,
  }));
  const army = originalArmy.map((unit, i) => ({
    unit,
    x: 1.2 + i * (10 / Math.max(1, originalArmy.length - 1)),
    y:
      19.9 +
      Math.sin((i / Math.max(1, originalArmy.length - 1)) * Math.PI) * 0.65,
    candidate: false,
  }));
  const figures = [...staged, ...army];
  ensurePortraits(s);
  root.innerHTML = `<main class="alliance-postlude" data-postlude-stage="${stage}"><section class="postlude-map"><canvas aria-label="Prisonniers et armée près de la prison sur la carte tactique"></canvas>${figures.map(({ unit, candidate }) => `<button class="prisoner ${candidate ? "" : "army-figure"}" ${candidate ? `data-recruit="${unit.id}"` : `data-army-unit="${unit.id}"`} aria-label="${esc(unit.name)} · ${esc(unitClass(unit).name)}"><span class="prisoner-label">${esc(unit.name)}</span>${candidate && p.claims[unit.id] ? `<img class="assigned-pawn" src="${p.claims[unit.id] === 1 ? wolf : bear}" alt="Joueur ${p.claims[unit.id]}">` : candidate && stage !== "recruit" ? `<span class="resistance-standard ${plant ? "is-planting" : ""}" style="--ally-color:rgb(${color})" role="img" aria-label="Rejoint la résistance de Rodéric"></span>` : ""}</button>`).join("")}</section><header><div><h1>${stage === "recruit" ? "Les prisonniers libérés" : stage === "standards" ? "La résistance de Rodéric" : stage === "name" ? "Votre alliance" : "Deux groupes, un même objectif"}</h1><p>${stage === "recruit" ? `${p.quota} recrues par joueur · Cliquez pour consulter la fiche, glissez un pion pour choisir.` : stage === "standards" ? "Les autres volontaires rejoignent Rodéric." : stage === "name" ? "Proposez le nom de votre alliance, puis validez chacun." : "Rodéric vous indique un refuge où vous organiser."}</p></div><div class="postlude-header-actions"><button data-action="coop-menu">Coop</button>${onSave ? "<button data-postlude-save>Sauvegarder</button>" : ""}</div></header><section class="postlude-controls">${stage === "recruit" ? [1, 2].map((n) => `<div class="recruit-player"><button class="${n === selectedOwner ? "selected" : ""}" data-owner="${n}" draggable="${!own || own === n}" ${own && own !== n ? "disabled" : ""}><img src="${n === 1 ? wolf : bear}" alt="">${esc(s.playerNames?.[n - 1] ?? `Joueur ${n}`)} · ${Object.values(p.claims).filter((v) => v === n).length}/${p.quota}</button><button data-ready="${n}" ${(own && own !== n) || p.ready.includes(n as 1 | 2) ? "disabled" : ""}>${p.ready.includes(n as 1 | 2) ? "Prêt" : "Valider"}</button></div>`).join("") : ""}${stage === "name" ? `<label>Nom de l’alliance <input data-alliance-name maxlength="40" value="${esc(p.name)}" placeholder="Ex. Les Veilleurs"></label><button data-propose>Proposer ce nom</button><span>${p.name ? esc(allianceCastleName(p.name)) : ""}</span>` : ""}${
    stage !== "recruit"
      ? [1, 2]
          .filter((n) => !own || own === n)
          .map(
            (n) =>
              `<button data-${stage === "name" ? "ready" : "advance"}="${n}" ${p.ready.includes(n as 1 | 2) ? "disabled" : ""}>${p.ready.includes(n as 1 | 2) ? "En attente du partenaire" : stage === "name" ? `Valider le nom · Joueur ${n}` : `Continuer · Joueur ${n}`}</button>`,
          )
          .join("")
      : ""
  }</section>${stage === "departure" ? `<section class="postlude-dialogue"><p><b>Rodéric :</b> « Vous aurez besoin d’un endroit discret pour vous organiser. Il existe un château abandonné, à l’écart des grandes routes. »</p><p><b>Maëlys :</b> « Nous pourrons y chercher un refuge. Mais il faudra rester prudents. »</p><p><b>Rodéric :</b> « Je vais continuer à rassembler des hommes. Nous gardons le contact. La résistance de Rodéric et ${esc(s.allianceName ?? p.name)} poursuivent le même but : renverser le Royaume. »</p></section>` : ""}<p class="postlude-status" role="status"></p><div class="postlude-zoom"><button data-postlude-zoom="1" aria-label="Zoomer">+</button><button data-postlude-zoom="-1" aria-label="Dézoomer">−</button></div></main>`;
  const dispatch = (owner: 1 | 2, intent: PostludeIntent) => {
    if (!own || owner === own) send(owner, intent);
  };
  root
    .querySelector<HTMLButtonElement>("[data-postlude-save]")
    ?.addEventListener("click", () => onSave?.());
  root.querySelectorAll<HTMLButtonElement>("[data-owner]").forEach((b) => {
    b.onclick = () => {
      selectedOwner = Number(b.dataset.owner) as 1 | 2;
      localChooser = selectedOwner;
      root
        .querySelectorAll("[data-owner]")
        .forEach((t) => t.classList.toggle("selected", t === b));
    };
    b.ondragstart = (e) => {
      selectedOwner = Number(b.dataset.owner) as 1 | 2;
      localChooser = selectedOwner;
      e.dataTransfer?.setData("text/plain", String(selectedOwner));
    };
  });
  root
    .querySelectorAll<HTMLButtonElement>("[data-recruit],[data-army-unit]")
    .forEach((b) => {
      const id = b.dataset.recruit ?? b.dataset.armyUnit!,
        unit = figures.find((f) => f.unit.id === id)!.unit;
      b.onpointerenter = () => (hovered = id);
      b.onpointerleave = () => (hovered = undefined);
      b.onfocus = () => (hovered = id);
      b.onblur = () => (hovered = undefined);
      b.onclick = () =>
        openReadOnlyCharacter(
          root,
          s,
          unit,
          stage === "recruit" && b.dataset.recruit
            ? {
                label:
                  p.claims[id] === selectedOwner
                    ? "Retirer mon pion"
                    : `Choisir pour ${s.playerNames?.[selectedOwner - 1] ?? `Joueur ${selectedOwner}`}`,
                choose: () =>
                  dispatch(selectedOwner, { action: "claim", unit: id }),
              }
            : undefined,
        );
      b.ondragover = (e) => {
        if (stage === "recruit" && b.dataset.recruit) e.preventDefault();
      };
      b.ondrop = (e) => {
        e.preventDefault();
        const n = Number(e.dataTransfer?.getData("text/plain"));
        if (stage === "recruit" && b.dataset.recruit && [1, 2].includes(n))
          dispatch(n as 1 | 2, { action: "claim", unit: id });
      };
    });
  root
    .querySelectorAll<HTMLButtonElement>("[data-ready]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          dispatch(Number(b.dataset.ready) as 1 | 2, { action: "ready" })),
    );
  root
    .querySelectorAll<HTMLButtonElement>("[data-advance]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          dispatch(Number(b.dataset.advance) as 1 | 2, { action: "advance" })),
    );
  root
    .querySelector<HTMLButtonElement>("[data-propose]")
    ?.addEventListener("click", () =>
      dispatch(own ?? selectedOwner, {
        action: "name",
        name: root.querySelector<HTMLInputElement>("[data-alliance-name]")!
          .value,
      }),
    );
  const canvas = root.querySelector("canvas")!,
    ctx = canvas.getContext("2d")!,
    map = root.querySelector<HTMLElement>(".postlude-map")!;
  let width = 14,
    camera = { x: 0, y: 14.5 },
    tile = 64,
    terrain: HTMLCanvasElement | undefined;
  const layout = () => {
    const rect = map.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    tile = rect.width / width;
    const height = rect.height / tile;
    camera.x = Math.max(0, Math.min(20 - width, camera.x));
    camera.y = Math.max(0, Math.min(Math.max(0, 24 - height), camera.y));
    for (const f of figures) {
      const b = root.querySelector<HTMLElement>(
        `[${f.candidate ? "data-recruit" : "data-army-unit"}="${f.unit.id}"]`,
      )!;
      b.style.left = `${(f.x + 0.5 - camera.x) * tile}px`;
      b.style.top = `${(f.y + 1 - camera.y) * tile}px`;
      b.style.width = `${tile * 0.92}px`;
      b.style.height = `${tile * 1.35}px`;
      b.style.setProperty("--token-size", `${tile * 0.36}px`);
    }
  };
  const observer = new ResizeObserver(layout);
  observer.observe(map);
  layout();
  const zoom = (direction: number) => {
    const centre = {
      x: camera.x + width / 2,
      y: camera.y + map.clientHeight / tile / 2,
    };
    width = Math.max(
      11,
      Math.min(20, width * (direction > 0 ? 0.85 : 1 / 0.85)),
    );
    camera = {
      x: centre.x - width / 2,
      y: centre.y - map.clientHeight / (map.clientWidth / width) / 2,
    };
    layout();
  };
  root
    .querySelectorAll<HTMLButtonElement>("[data-postlude-zoom]")
    .forEach((b) => (b.onclick = () => zoom(Number(b.dataset.postludeZoom))));
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1 : -1);
  };
  map.addEventListener("wheel", wheel, { passive: false });
  let drag: { x: number; y: number; cx: number; cy: number } | undefined;
  map.onpointerdown = (e) => {
    if (e.button !== 0 || (e.target as Element).closest("button")) return;
    drag = { x: e.clientX, y: e.clientY, cx: camera.x, cy: camera.y };
    map.setPointerCapture(e.pointerId);
  };
  map.onpointermove = (e) => {
    if (!drag) return;
    camera = {
      x: drag.cx + (drag.x - e.clientX) / tile,
      y: drag.cy + (drag.y - e.clientY) / tile,
    };
    layout();
  };
  map.onpointerup = map.onpointercancel = (e) => {
    drag = undefined;
    if (map.hasPointerCapture(e.pointerId))
      map.releasePointerCapture(e.pointerId);
  };
  void Promise.all([
    prepareCampBattleLayer(s),
    warmSprites(
      figures.map((f) => {
        const assigned = p.claims[f.unit.id];
        return f.candidate
          ? {
              ...f.unit,
              owner: assigned ?? 1,
              campAlly: !assigned,
              neutralTeam: stage === "recruit" && !assigned,
            }
          : f.unit;
      }),
      s.teamColors,
      ["idle"],
    ),
  ])
    .then(([background]) => {
      terrain = background;
    })
    .catch(() => {
      if (!disposed)
        root.querySelector(".postlude-status")!.textContent =
          "Le décor n’a pas pu être chargé. Actualisez pour réessayer.";
    });
  const draw = (now: number) => {
    if (disposed || !canvas.isConnected) return;
    const dpr = canvas.width / map.clientWidth;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, map.clientWidth, map.clientHeight);
    if (terrain)
      ctx.drawImage(
        terrain,
        -camera.x * tile,
        -camera.y * tile,
        20 * tile,
        24 * tile,
      );
    for (const f of [...figures].sort((a, b) => a.y - b.y)) {
      const assigned = p.claims[f.unit.id],
        u = f.candidate
          ? {
              ...f.unit,
              owner: assigned ?? 1,
              campAlly: !assigned,
              neutralTeam: stage === "recruit" && !assigned,
            }
          : f.unit;
      ctx.save();
      if (hovered === u.id)
        ctx.filter =
          "drop-shadow(1px 0 0 #ffe899) drop-shadow(-1px 0 0 #ffe899) drop-shadow(0 1px 2px #e6bf50)";
      drawResourceFrame(
        ctx,
        unitSpriteProfile(u),
        "idle",
        0,
        (f.x - camera.x) * tile,
        (f.y - camera.y) * tile - tile * 0.5,
        tile,
        tile * 1.5,
        false,
        colorForUnit(s.teamColors, u),
        "world",
        { idleTime: now },
      );
      ctx.restore();
    }
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    map.removeEventListener("wheel", wheel);
    root.querySelector(".inspection-sheet")?.remove();
  };
}
