import { resolveClip } from "../sprites/catalog";
import { resourceRect } from "../sprites/geometry";
import { anatomicalPlacement } from "../sprites/display-scale";
import * as E from "../engine";
import {
  unitSpriteProfile,
  warmSprites,
  drawResourceFrame,
} from "../sprites/resources";
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const classLabel = (id: string, gender: E.Gender) =>
  id === "man_at_arms" && gender === "female"
    ? "Homme d’armes · Femme"
    : gender === "female"
      ? (E.classes[id].femaleName ?? E.classes[id].name)
      : E.classes[id].name;
export function creatorMarkup(
  drafts: [E.HeroConfig, E.HeroConfig],
  companions: [string[], string[]],
  colors: E.TeamColors,
  flow: E.CreationFlow,
  view?: { owner: 1 | 2; name: string },
) {
  if (flow.step === 1)
    return `<main class="config-screen expedition-creator creator-factions"><header class="creator-toolbar"><button data-action="new">← Retour</button><h1>Factions</h1></header><div class="creator-parties">${drafts.map((h, i) => `<section class="creator-party ${h.faction === "north" ? "north-party" : "knight-party"}"><h2>Joueur ${i + 1}</h2><div class="faction-choice-icon">${h.faction === "north" ? "ᚱ" : "✦"}</div><h3>${h.faction === "north" ? "Les Vikings" : "Les Chevaliers"}</h3><div class="segmented"><button data-action="faction-${i + 1}-north" class="${h.faction === "north" ? "chosen" : ""}">Vikings</button><button data-action="faction-${i + 1}-knight" class="${h.faction === "knight" ? "chosen" : ""}">Chevaliers</button></div></section>`).join("")}</div><footer class="config-bottom creator-bottom"><button data-action="creator-factions-ready" class="primary">Créer nos personnages →</button></footer></main>`;
  return `<main class="config-screen expedition-creator${view ? " online-owner" : ""}" data-creation-step="${flow.step}"><header class="creator-toolbar"><button data-action="${view ? "coop-menu" : "creator-back"}">${view ? "Salon" : "← Retour"}</button><h1>${view ? esc(view.name) + " · Votre personnage" : "Personnages"}</h1></header><div class="creator-parties">${drafts
    .map((h, i) => {
      if (view && i + 1 !== view.owner) return "";
      const owner = (i + 1) as 1 | 2,
        north = h.faction === "north",
        rgb = E.teamPalette[E.colorForOwner(colors, owner)].rgb.join(",");
      return `<section class="creator-party ${north ? "north-party" : "knight-party"}" style="--party-rgb:${rgb}" aria-label="Joueur ${owner} · ${north ? "Vikings" : "Chevaliers"}"><header class="creator-party-heading"><span class="faction-seal" aria-hidden="true">${north ? "ᚱ" : "✦"}</span><div><span class="eyebrow">${view ? esc(view.name) : `JOUEUR ${owner}`}</span><h2>${north ? "Les Vikings" : "Les Chevaliers"}</h2></div><div hidden class="segmented"><button data-action="faction-${owner}-north" class="${north ? "chosen" : ""}">Vikings</button><button data-action="faction-${owner}-knight" class="${north ? "" : "chosen"}">Chevaliers</button></div></header>${
        flow.step === 2
          ? flow.heroReady[i]
            ? `<div class="creator-ready"><p>${esc(h.name)} · ${esc(classLabel(h.classId, h.gender))}</p><span>Groupe prêt ✓</span></div>`
            : `<fieldset class="hero-validation" ${flow.heroReady[i] ? "disabled" : ""}><legend>Vous</legend><article class="creator-hero hero-form"><div class="creator-hero-visual"><canvas width="150" height="175" data-creator-hero="${i}" aria-label="Votre personnage sur la carte"></canvas><strong class="hero-display-name" data-hero-display="${i}">${esc(h.name)}</strong></div><div class="creator-hero-fields"><label>${view ? "Nom de votre personnage" : `Nom — joueur ${owner}`}<input id="hero-name-${owner}" maxlength="32" value="${esc(h.name)}" required></label><div class="creator-fields-row"><label>${view ? "Sexe" : `Sexe — joueur ${owner}`}<select id="hero-gender-${owner}"><option value="male" ${h.gender === "male" ? "selected" : ""}>Homme</option><option value="female" ${h.gender === "female" ? "selected" : ""}>Femme</option></select></label><label>${view ? "Classe" : `Classe — joueur ${owner}`}<select id="hero-class-${owner}">${E.startingHeroClasses(
                h.faction,
              )
                .map(
                  (c) =>
                    `<option value="${c.id}" ${h.classId === c.id ? "selected" : ""}>${esc(classLabel(c.id, h.gender))}</option>`,
                )
                .join(
                  "",
                )}</select></label></div><p class="creator-role">${esc(E.classes[h.classId].role)}</p>${h.classId === "raider" ? `<label>Arme initiale<select data-starter="${i}"><option value="axe_shield" ${h.weaponId !== "sword_shield" ? "selected" : ""}>Hache</option><option value="sword_shield" ${h.weaponId === "sword_shield" ? "selected" : ""}>Épée</option></select></label>` : ""}</div></article></fieldset><button class="hero-confirm primary" data-action="creator-hero-ready-${i}" ${flow.heroReady[i] ? "disabled" : ""}>${flow.heroReady[i] ? "Personnage validé ✓" : "Continuer"}</button>`
          : `<p class="creator-chief-summary">${esc(h.name)} · ${esc(classLabel(h.classId, h.gender))}</p>`
      }</section>`;
    })
    .join(
      "",
    )}</div><footer class="config-bottom creator-bottom">${view ? "" : '<button data-action="creator-back">← Étape précédente</button>'}<button data-action="team-colors">Couleurs des équipes</button>${flow.step === 3 ? `<button data-action="begin" class="primary" ${flow.partyReady.every(Boolean) ? "" : "disabled"}>Commencer le prologue →</button>` : ""}</footer></main>`;
}
let request = 0;
export async function paintCreatorSprites(
  root: HTMLElement,
  drafts: [E.HeroConfig, E.HeroConfig],
  colors: E.TeamColors,
) {
  const current = ++request;
  root
    .querySelectorAll<HTMLCanvasElement>(
      "[data-creator-hero],[data-creator-companion]",
    )
    .forEach((c) => {
      c.dataset.loaded = "false";
    });
  const previews = Array.from(
    root.querySelectorAll<HTMLCanvasElement>(
      "[data-creator-hero],[data-creator-companion]",
    ),
  )
    .filter((canvas) => !canvas.closest("[hidden]"))
    .map((canvas) => {
      let u: E.Unit;
      let owner: 1 | 2;
      if (canvas.dataset.creatorHero !== undefined) {
        const i = Number(canvas.dataset.creatorHero),
          h = drafts[i];
        owner = (i + 1) as 1 | 2;
        u = E.makeClassUnit(
          "preview-hero",
          owner,
          owner,
          h.classId,
          h.name,
          0,
          0,
          h.gender,
        );
        if (h.weaponId) {
          u.activeWeaponId = h.weaponId;
          E.syncWeapon(u);
        }
      } else {
        const [index, id] = canvas.dataset.creatorCompanion!.split(":"),
          c = E.companionRoster.find((c) => c.id === id)!;
        owner = (Number(index) + 1) as 1 | 2;
        u = E.makeClassUnit(
          "preview-" + id,
          owner,
          owner,
          c.classId,
          c.name,
          0,
          0,
          c.gender,
        );
      }
      return { canvas, u };
    });
  await warmSprites(
    previews.map((p) => p.u),
    colors,
    ["idle"],
  );
  if (current !== request || !root.querySelector(".expedition-creator")) return;
  for (const { canvas, u } of previews) {
    if (
      !canvas.isConnected ||
      !canvas.getClientRects().length ||
      !canvas.getBoundingClientRect().width
    )
      continue;
    const bounds = canvas.getBoundingClientRect(),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(bounds.width * dpr));
    canvas.height = Math.max(1, Math.round(bounds.height * dpr));
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    const displayRatio = 1 / dpr;
    const profile = unitSpriteProfile(u);
    const body =
      (canvas.closest(".online-owner") ? 160 : 96) /
      Math.max(0.1, displayRatio);
    const idle = resolveClip(profile, "idle"),
      rect = idle && resourceRect(idle, 0);
    const placement = rect
      ? {
          scale: body / (rect.bodyHeight ?? rect.height),
          ground: rect.bodyGround ?? rect.y + rect.height,
          anchorX: rect.anchorX,
        }
      : anatomicalPlacement(profile, "idle", body);
    // Render away from the small preview first: no weapon or foot can be
    // clipped before its visible bounds have been measured.
    const scratch = document.createElement("canvas");
    scratch.width = scratch.height = 1024;
    const sourceContext = scratch.getContext("2d")!;
    const drawn = drawResourceFrame(
      sourceContext,
      profile,
      "idle",
      0,
      256,
      128,
      512,
      512,
      true,
      E.colorForOwner(colors, u.owner),
      "world",
      placement,
    );
    const pixels = sourceContext.getImageData(0, 0, 1024, 1024).data;
    let left = 1024,
      right = -1,
      top = 1024,
      bottom = -1;
    for (let y = 0; y < 1024; y++)
      for (let x = 0; x < 1024; x++)
        if (pixels[(y * 1024 + x) * 4 + 3] > 0) {
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    const desired = Math.round(canvas.height - 10 * dpr);
    if (bottom >= 0) {
      const width = right - left + 1,
        height = bottom - top + 1,
        fit = Math.min(
          1,
          (canvas.width - 12 * dpr) / width,
          (canvas.height - 18 * dpr) / height,
        ),
        dw = Math.round(width * fit),
        dh = Math.round(height * fit);
      ctx.drawImage(
        scratch,
        left,
        top,
        width,
        height,
        Math.round((canvas.width - dw) / 2),
        desired - dh + 1,
        dw,
        dh,
      );
    }
    canvas.dataset.groundLine = String(desired / dpr);
    canvas.dataset.smoothing = String(ctx.imageSmoothingEnabled);
    canvas.dataset.loaded = String(drawn);
    canvas.dataset.bodyHeight = "96";
    canvas.dataset.displayRatio = String(displayRatio);
  }
}
