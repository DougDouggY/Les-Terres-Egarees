import type { Campaign } from "../game/types";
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
  const p = s.alliancePostlude!;
  let disposed = false,
    frame = 0,
    selectedOwner: 1 | 2 = own ?? localChooser;
  const flagColor =
    teamPalette[
      colorForUnit(s.teamColors, { owner: 1, campAlly: true })
    ].rgb.join(",");
  const stage = p.stage;
  const plant =
    stage === "standards" &&
    root
      .querySelector(".alliance-postlude")
      ?.getAttribute("data-postlude-stage") !== "standards";
  root.innerHTML = `<main class="alliance-postlude" data-postlude-stage="${stage}"><header><button data-action="coop-menu">Coopération</button>${onSave ? "<button data-postlude-save>Sauvegarder</button>" : ""}<h1>${stage === "recruit" ? "Les prisonniers libérés" : stage === "standards" ? "La résistance de Rodéric" : stage === "name" ? "Votre alliance" : "Deux groupes, un même objectif"}</h1><p>${stage === "recruit" ? `Choisissez ${p.quota} compagnons par joueur. Placez vos pions sur les unités.` : stage === "standards" ? "Les autres volontaires rejoignent Rodéric." : stage === "name" ? "Proposez ensemble le nom de votre alliance, puis validez chacun." : "Rodéric vous indique un refuge discret où vous organiser."}</p></header><section class="postlude-map"><canvas width="1280" height="640" aria-label="Prisonniers sur la carte tactique du camp"></canvas>${p.candidates.map((u) => `<button class="prisoner" data-recruit="${u.id}" style="left:${((u.x + 0.5) / 20) * 100}%;top:${((u.y - 14 + 0.5) / 10) * 100}%" aria-label="${esc(u.name)} · ${esc(unitClass(u).name)}"><span class="prisoner-label">${esc(u.name)}<small>${esc(unitClass(u).name)} · Nv. ${u.level}</small></span>${p.claims[u.id] ? `<img class="assigned-pawn" src="${p.claims[u.id] === 1 ? wolf : bear}" alt="Joueur ${p.claims[u.id]}">` : stage !== "recruit" ? `<span class="resistance-standard ${plant ? "is-planting" : ""}" style="--ally-color:rgb(${flagColor})" role="img" aria-label="Rejoint la résistance de Rodéric"></span>` : ""}</button>`).join("")}</section><section class="postlude-controls">${stage === "recruit" ? [1, 2].map((n) => `<div class="recruit-player"><button class="${n === selectedOwner ? "selected" : ""}" data-owner="${n}" draggable="${!own || own === n}" ${own && own !== n ? "disabled" : ""}><img src="${n === 1 ? wolf : bear}" alt="">${esc(s.playerNames?.[n - 1] ?? `Joueur ${n}`)} · ${Object.values(p.claims).filter((v) => v === n).length}/${p.quota}</button><button data-ready="${n}" ${(own && own !== n) || p.ready.includes(n as 1 | 2) ? "disabled" : ""}>${p.ready.includes(n as 1 | 2) ? "Prêt" : "Valider mes recrues"}</button></div>`).join("") : ""}${stage === "name" ? `<label>Nom de l’alliance <input data-alliance-name maxlength="40" value="${esc(p.name)}" placeholder="Ex. Les Veilleurs"></label><button data-propose>Proposer ce nom</button><p>${p.name ? esc(allianceCastleName(p.name)) : ""}</p>` : ""}${
    stage !== "recruit"
      ? [1, 2]
          .filter((n) => !own || n === own)
          .map(
            (n) =>
              `<button data-${stage === "name" ? "ready" : "advance"}="${n}" ${p.ready.includes(n as 1 | 2) ? "disabled" : ""}>${p.ready.includes(n as 1 | 2) ? "En attente du partenaire" : stage === "name" ? `Valider le nom · Joueur ${n}` : `Continuer · Joueur ${n}`}</button>`,
          )
          .join("")
      : ""
  }</section>${stage === "departure" ? `<section class="postlude-dialogue"><p><b>Rodéric :</b> « Vous aurez besoin d’un endroit discret pour vous organiser. Il existe un château abandonné, à l’écart des grandes routes. »</p><p><b>Maëlys :</b> « Nous pourrons y chercher un refuge. Mais il faudra rester prudents. »</p><p><b>Rodéric :</b> « De mon côté, je vais continuer à rassembler des hommes. Nous gardons le contact. La résistance de Rodéric et ${esc(s.allianceName ?? p.name)} poursuivent le même but : renverser le Royaume. »</p></section>` : ""}<p class="postlude-status" role="status"></p></main>`;
  const saveButton = root.querySelector<HTMLButtonElement>(
    "[data-postlude-save]",
  );
  if (saveButton) saveButton.onclick = () => onSave?.();
  const status = root.querySelector<HTMLElement>(".postlude-status")!;
  const dispatch = (owner: 1 | 2, intent: PostludeIntent) => {
    if (own && owner !== own) return;
    send(owner, intent);
  };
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
  root.querySelectorAll<HTMLButtonElement>("[data-recruit]").forEach((b) => {
    b.onclick = () => {
      if (stage === "recruit")
        dispatch(selectedOwner, { action: "claim", unit: b.dataset.recruit! });
    };
    b.ondragover = (e) => {
      if (stage === "recruit") e.preventDefault();
    };
    b.ondrop = (e) => {
      e.preventDefault();
      const owner = Number(e.dataTransfer?.getData("text/plain"));
      if (stage === "recruit" && [1, 2].includes(owner))
        dispatch(owner as 1 | 2, { action: "claim", unit: b.dataset.recruit! });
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
  const propose = root.querySelector<HTMLButtonElement>("[data-propose]");
  if (propose)
    propose.onclick = () =>
      dispatch(own ?? selectedOwner, {
        action: "name",
        name: root.querySelector<HTMLInputElement>("[data-alliance-name]")!
          .value,
      });
  const canvas = root.querySelector("canvas")!,
    ctx = canvas.getContext("2d")!;
  void Promise.all([
    prepareCampBattleLayer(s),
    warmSprites(
      p.candidates.map((unit) => ({
        ...unit,
        owner: p.claims[unit.id] ?? 1,
        campAlly: !p.claims[unit.id],
        neutralTeam: stage === "recruit" && !p.claims[unit.id],
      })),
      s.teamColors,
      ["idle"],
    ),
  ])
    .then(([terrain]) => {
      const draw = (now: number) => {
        if (disposed || !canvas.isConnected) return;
        ctx.clearRect(0, 0, 1280, 640);
        ctx.drawImage(terrain, 0, 14 * 64, 20 * 64, 10 * 64, 0, 0, 1280, 640);
        for (const unit of p.candidates) {
          const assigned = p.claims[unit.id];
          const display = {
            ...unit,
            owner: assigned ?? 1,
            campAlly: !assigned,
            neutralTeam: stage === "recruit" && !assigned,
          };
          drawResourceFrame(
            ctx,
            unitSpriteProfile(unit),
            "idle",
            0,
            unit.x * 64 - 8,
            (unit.y - 14) * 64 - 55,
            80,
            100,
            false,
            colorForUnit(s.teamColors, display),
            "world",
            { idleTime: now },
          );
        }
        frame = requestAnimationFrame(draw);
      };
      frame = requestAnimationFrame(draw);
    })
    .catch(() => {
      if (!disposed)
        status.textContent =
          "Le décor n’a pas pu être chargé. Actualisez pour réessayer.";
    });
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
  };
}
