import atlas from "../assets/ui/world-journey-map.webp?url";
import wolf from "../assets/ui/lobby-pawns/wolf.png?url";
import bear from "../assets/ui/lobby-pawns/bear.png?url";
import fogTexture from "../assets/ui/world-journey-fog.webp?url";
import {
  CooperativeWorldJourney,
  worldStops,
  worldGroupStops,
  chapterRoute,
  worldDistance,
  type WorldPoint,
  worldPlaceNames,
  maelysCave,
  journeyLight,
  journeyPlaceName,
} from "../data/world-journey";
import { readTeamPreferences } from "../team-preferences";
import { colorForUnit, teamPalette } from "../game/team-colors";
import "./world-journey-preview.css";
export async function openWorldJourney(
  root: HTMLElement,
  back: () => void,
  allianceName?: string,
) {
  const clouds = new Image();
  const atlasImage = new Image();
  atlasImage.src = atlas;
  clouds.src = fogTexture;
  await Promise.all([clouds.decode(), atlasImage.decode()]);
  const journey = new CooperativeWorldJourney(allianceName);
  const allyColor =
    teamPalette[
      colorForUnit(readTeamPreferences(), { owner: 1, campAlly: true })
    ].rgb;
  root.innerHTML = `<main class="journey-preview"><header><button data-journey-back>← Accueil</button><h1>Carte du monde · test</h1><button data-journey-full>Vue plein écran</button><label><input type="checkbox" data-journey-fog checked> Brume</label><label>Vitesse <select data-journey-speed><option value="0.5">×0,5</option><option value="1" selected>×1</option><option value="2">×2</option><option value="4">×4</option><option value="8">×8</option></select></label><label>Lumière <select data-journey-light><option value="auto">Automatique</option><option value="12">Jour</option><option value="19">Coucher du jour</option><option value="0">Nuit</option><option value="6">Lever du jour</option></select></label></header><nav class="journey-chapters" aria-label="Chapitres du voyage">${worldStops.map((s, i) => `<button data-journey-to="${i}" aria-label="${s.id === "prologue" ? "Prologue" : `Chapitre ${s.label}${s.optional ? " facultatif" : ""}`}">${s.label}</button>`).join("")}</nav><section class="journey-scroll" aria-label="Carte ancienne : glisser pour déplacer, molette pour zoomer"><div class="journey-art"><img class="journey-atlas" src="${atlas}" alt="Carte ancienne des terres, des ports, du détroit et du pont" draggable="false"><svg class="journey-routes" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${[
    ...new Set(
      worldGroupStops.flatMap((stops) =>
        stops.slice(1).map((_, i) =>
          chapterRoute(i, i + 1, stops)
            .map((p) => `${p.x * 1000},${p.y * 1000}`)
            .join(" "),
        ),
      ),
    ),
  ]
    .map((points) => `<polyline points="${points}"/>`)
    .join(
      "",
    )}</svg><canvas class="journey-fog" aria-hidden="true"></canvas><div class="journey-light journey-night" aria-hidden="true"></div><div class="journey-light journey-sunset" aria-hidden="true"></div><div class="journey-markers">${worldStops.map((s, i) => `<button class="journey-node" data-journey-pin="${i}" data-journey-to="${i}" style="left:${s.x * 100}%;top:${s.y * 100}%" aria-label="${s.id === "prologue" ? "Prologue" : `Chapitre ${s.label}`}">${worldPlaceNames[s.id]}</button>`).join("")}<span class="journey-node journey-cave" style="left:${maelysCave.x * 100}%;top:${maelysCave.y * 100}%">Refuge de Maëlys</span></div>${[wolf, bear].map((src, i) => `<div class="journey-banner journey-party-${i}" data-party="${i === 0 ? "wolf" : "bear"}" role="img" aria-label="Groupe ${i === 0 ? "du loup" : "de l’ours"}"><img src="${src}" alt="" draggable="false"></div>`).join("")}<div class="journey-garrison" hidden role="img" aria-label="Étendard des alliés : la garnison reste dans la forteresse" style="left:${worldStops[7].x * 100}%;top:${worldStops[7].y * 100}%;--garrison-color:rgb(${allyColor.join(",")})"><span></span></div></div></section><footer><div><button data-journey-prev>Précédent</button><button data-journey-next>Suivant</button><button data-journey-all>Tout le trajet</button><button data-journey-pause disabled>Pause</button><button data-journey-reset>Recommencer</button></div><p data-journey-status role="status">Prologue</p><div class="journey-six" hidden><button data-journey-winner="castle">Défense terminée en premier</button><button data-journey-winner="ambush">Embuscade terminée en premier</button></div><button data-journey-finish-six hidden>Terminer le second combat</button><label>Rencontre nocturne <select data-journey-encounter><option value="combat">Arrêt pour le combat</option><option value="continue">Poursuivre sans combat</option></select></label><span data-journey-clock></span><div class="journey-zoom"><button data-journey-zoom="-1" aria-label="Dézoomer">−</button><button data-journey-fit>Ajuster</button><button data-journey-zoom="1" aria-label="Zoomer">+</button></div></footer><button class="journey-label-toggle" data-journey-labels aria-pressed="true" title="Afficher ou masquer les noms des lieux">Noms des lieux</button><button class="journey-exit-full" data-journey-exit-full hidden>Revenir aux commandes</button><div class="journey-cinematic-caption" hidden></div></main>`;
  const page = root.querySelector<HTMLElement>(".journey-preview")!,
    scroll = root.querySelector<HTMLElement>(".journey-scroll")!,
    art = root.querySelector<HTMLElement>(".journey-art")!;
  const image = root.querySelector<HTMLImageElement>(".journey-atlas")!,
    flags = Array.from(root.querySelectorAll<HTMLElement>(".journey-banner")),
    fog = root.querySelector<HTMLCanvasElement>(".journey-fog")!,
    fogToggle = root.querySelector<HTMLInputElement>("[data-journey-fog]")!;
  const mask = document.createElement("canvas");
  const brushes: WorldPoint[] = [];
  let disposed = false,
    raf = 0,
    zoom = 1,
    last = performance.now(),
    painted = 0,
    lastToken = "",
    ratio = atlasImage.naturalWidth / atlasImage.naturalHeight;
  let immersive = false;
  let labelsVisible = true;
  const canvasSize = () => {
    fog.width = mask.width = atlasImage.naturalWidth;
    fog.height = mask.height = atlasImage.naturalHeight;
  };
  canvasSize();
  const resetFog = () => {
    const ctx = mask.getContext("2d")!;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, mask.width, mask.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(clouds, 0, 0, mask.width, mask.height);
    painted = 0;
    brushes.length = 0;
  };
  const paintFog = () => {
    if (painted > journey.trail.length) resetFog();
    const ctx = mask.getContext("2d")!;
    ctx.globalCompositeOperation = "destination-out";
    for (const p of journey.trail.slice(painted)) {
      if (brushes.some((b) => worldDistance(b, p) < 23)) continue;
      brushes.push(p);
      const x = p.x * mask.width,
        y = p.y * mask.height,
        r = mask.width * 0.072 * (0.94 + 0.12 * Math.sin(p.x * 97 + p.y * 73));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "#000");
      g.addColorStop(0.32, "#000f");
      g.addColorStop(0.68, "#000b");
      g.addColorStop(1, "#0000");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    painted = journey.trail.length;
    const view = fog.getContext("2d")!;
    view.clearRect(0, 0, fog.width, fog.height);
    view.drawImage(mask, 0, 0);
  };
  resetFog();
  const layout = () => {
    const fit = immersive
      ? Math.max(scroll.clientWidth, scroll.clientHeight * ratio)
      : Math.min(scroll.clientWidth - 24, (scroll.clientHeight - 24) * ratio);
    art.style.width = `${Math.max(260, fit) * zoom}px`;
    page.dataset.zoom = zoom.toFixed(2);
  };
  const observer = new ResizeObserver(layout);
  observer.observe(scroll);
  image.onload = () => {
    ratio = image.naturalWidth / image.naturalHeight;
    layout();
  };
  const controls = () => {
    const moving = journey.moving,
      token = `${journey.reached}:${journey.destination}:${moving}:${journey.paused}:${fogToggle.checked}:${journey.phaseLabel}:${journey.canResolveSix}:${journey.canFinishSix}:${journey.homeOccupied}:${journey.fortressOccupied}`;
    if (token === lastToken) return;
    lastToken = token;
    root
      .querySelectorAll<HTMLButtonElement>("[data-journey-to]")
      .forEach((b) => {
        const index = Number(b.dataset.journeyTo);
        b.disabled = moving;
        b.setAttribute(
          "aria-current",
          index === journey.reached ? "step" : "false",
        );
        if (b.hasAttribute("data-journey-pin")) {
          b.textContent = journeyPlaceName(worldStops[index].id, journey);
          b.hidden =
            index === 1 ||
            index === 6 ||
            index === 9 ||
            (fogToggle.checked && !journey.revealed(worldStops[index]));
        }
      });
    root.querySelector<HTMLButtonElement>("[data-journey-prev]")!.disabled =
      moving || journey.reached === 0;
    root.querySelector<HTMLButtonElement>("[data-journey-next]")!.disabled =
      moving || journey.reached === worldStops.length - 1;
    root.querySelector<HTMLButtonElement>("[data-journey-all]")!.disabled =
      moving;
    const pause = root.querySelector<HTMLButtonElement>(
      "[data-journey-pause]",
    )!;
    pause.disabled = !moving;
    pause.textContent = journey.paused ? "Reprendre" : "Pause";
    root.querySelector("[data-journey-status]")!.textContent =
      journey.phaseLabel + (journey.paused ? " · Pause" : "");
    root.querySelector<HTMLElement>(".journey-six")!.hidden =
      !journey.canResolveSix;
    root.querySelector<HTMLElement>("[data-journey-finish-six]")!.hidden =
      !journey.canFinishSix;
    root.querySelector<HTMLElement>(".journey-cave")!.hidden =
      fogToggle.checked && !journey.revealed(maelysCave);
    root.querySelector<HTMLElement>(".journey-cinematic-caption")!.textContent =
      journey.phaseLabel;
    root.querySelector<HTMLElement>(".journey-garrison")!.hidden =
      !journey.fortressOccupied ||
      (fogToggle.checked && !journey.revealed(worldStops[7]));
    page.dataset.chapter = worldStops[journey.reached].id;
    page.dataset.moving = String(moving);
    page.dataset.explored = String(journey.trail.length);
    page.dataset.separated = String(journey.separated);
  };
  root.querySelector<HTMLButtonElement>("[data-journey-labels]")!.onclick = (
    e,
  ) => {
    labelsVisible = !labelsVisible;
    page.classList.toggle("hide-place-labels", !labelsVisible);
    (e.currentTarget as HTMLButtonElement).setAttribute(
      "aria-pressed",
      String(labelsVisible),
    );
  };
  const start = (index: number) => {
    journey.travelTo(index);
    controls();
  };
  root
    .querySelectorAll<HTMLButtonElement>("[data-journey-to]")
    .forEach((b) => (b.onclick = () => start(Number(b.dataset.journeyTo))));
  root.querySelector<HTMLButtonElement>("[data-journey-prev]")!.onclick = () =>
    start(journey.reached - 1);
  root.querySelector<HTMLButtonElement>("[data-journey-next]")!.onclick = () =>
    start(journey.reached + 1);
  const reset = () => {
    journey.reset();
    resetFog();
    paintFog();
    lastToken = "";
    controls();
    scroll.scrollTo({ left: 0, top: 0 });
  };
  root.querySelector<HTMLButtonElement>("[data-journey-reset]")!.onclick =
    reset;
  root.querySelector<HTMLButtonElement>("[data-journey-all]")!.onclick = () => {
    if (journey.reached === worldStops.length - 1) reset();
    start(worldStops.length - 1);
  };
  root.querySelector<HTMLButtonElement>("[data-journey-pause]")!.onclick =
    () => {
      journey.paused = !journey.paused;
      controls();
    };
  fogToggle.onchange = () => {
    fog.hidden = !fogToggle.checked;
    page.dataset.fog = String(fogToggle.checked);
    lastToken = "";
    controls();
  };
  root.querySelectorAll<HTMLButtonElement>("[data-journey-winner]").forEach(
    (b) =>
      (b.onclick = () => {
        journey.resolveChapterSix(
          b.dataset.journeyWinner as "castle" | "ambush",
        );
        lastToken = "";
        controls();
      }),
  );
  root.querySelector<HTMLSelectElement>("[data-journey-encounter]")!.onchange =
    (e) => {
      journey.encounterChoice = (e.target as HTMLSelectElement).value as
        "combat" | "continue";
    };
  root.querySelector<HTMLButtonElement>("[data-journey-finish-six]")!.onclick =
    () => {
      journey.finishChapterSix();
      lastToken = "";
      controls();
    };
  const fullView = (value: boolean) => {
    immersive = value;
    page.classList.toggle("is-immersive", value);
    root.querySelector<HTMLElement>("[data-journey-exit-full]")!.hidden =
      !value;
    root.querySelector<HTMLElement>(".journey-cinematic-caption")!.hidden =
      !value;
    zoom = 1;
    layout();
    const group = journey.position;
    scroll.scrollTo({
      left: Math.max(0, group.x * art.clientWidth - scroll.clientWidth / 2),
      top: Math.max(0, group.y * art.clientHeight - scroll.clientHeight / 2),
    });
  };
  root.querySelector<HTMLButtonElement>("[data-journey-full]")!.onclick = () =>
    fullView(true);
  root.querySelector<HTMLButtonElement>("[data-journey-exit-full]")!.onclick =
    () => fullView(false);
  const changeZoom = (next: number, anchor?: { x: number; y: number }) => {
    const rect = art.getBoundingClientRect(),
      at = anchor ?? { x: scroll.clientWidth / 2, y: scroll.clientHeight / 2 };
    const parent = scroll.getBoundingClientRect(),
      px = (at.x + parent.left - rect.left) / rect.width,
      py = (at.y + parent.top - rect.top) / rect.height;
    zoom = Math.max(1, Math.min(3.5, next));
    layout();
    scroll.scrollLeft = art.offsetLeft + px * art.clientWidth - at.x;
    scroll.scrollTop = art.offsetTop + py * art.clientHeight - at.y;
  };
  root
    .querySelectorAll<HTMLButtonElement>("[data-journey-zoom]")
    .forEach(
      (b) =>
        (b.onclick = () =>
          changeZoom(zoom * (Number(b.dataset.journeyZoom) > 0 ? 1.25 : 0.8))),
    );
  root.querySelector<HTMLButtonElement>("[data-journey-fit]")!.onclick = () => {
    zoom = 1;
    layout();
    scroll.scrollTo({ left: 0, top: 0 });
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const r = scroll.getBoundingClientRect();
    changeZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), {
      x: e.clientX - r.left,
      y: e.clientY - r.top,
    });
  };
  scroll.addEventListener("wheel", wheel, { passive: false });
  let drag: { x: number; y: number; left: number; top: number } | undefined;
  scroll.onpointerdown = (e) => {
    if (e.button !== 0 || (e.target as Element).closest("button")) return;
    drag = {
      x: e.clientX,
      y: e.clientY,
      left: scroll.scrollLeft,
      top: scroll.scrollTop,
    };
    scroll.setPointerCapture(e.pointerId);
  };
  scroll.onpointermove = (e) => {
    if (!drag) return;
    scroll.scrollLeft = drag.left + drag.x - e.clientX;
    scroll.scrollTop = drag.top + drag.y - e.clientY;
  };
  scroll.onpointerup = scroll.onpointercancel = (e) => {
    drag = undefined;
    if (scroll.hasPointerCapture(e.pointerId))
      scroll.releasePointerCapture(e.pointerId);
  };
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    observer.disconnect();
    scroll.removeEventListener("wheel", wheel);
  }
  root.querySelector<HTMLButtonElement>("[data-journey-back]")!.onclick =
    () => {
      dispose();
      back();
    };
  const tick = (now: number) => {
    if (disposed) return;
    const before = journey.trail.length;
    journey.update(
      (now - last) / 1000,
      Number(
        root.querySelector<HTMLSelectElement>("[data-journey-speed]")!.value,
      ),
    );
    last = now;
    flags.forEach((flag, i) => {
      const group = journey.groups[i];
      flag.style.left = `${group.position.x * 100}%`;
      flag.style.top = `${group.position.y * 100}%`;
      flag.style.setProperty(
        "--party-offset",
        journey.separated ? "0px" : i === 0 ? "-14px" : "14px",
      );
      flag.dataset.x = group.position.x.toFixed(5);
      flag.dataset.y = group.position.y.toFixed(5);
      flag.classList.toggle("is-moving", group.moving && !group.paused);
    });
    page.dataset.separated = String(journey.separated);
    if (journey.trail.length !== before || !painted) {
      paintFog();
      lastToken = "";
    }
    const choice = root.querySelector<HTMLSelectElement>(
      "[data-journey-light]",
    )!.value;
    const light = journeyLight(
      choice === "auto" ? journey.hour : Number(choice),
    );
    page.dataset.light = light.label;
    page.dataset.hour = String(journey.hour);
    root.querySelector<HTMLElement>(".journey-night")!.style.opacity = String(
      light.night,
    );
    root.querySelector<HTMLElement>(".journey-sunset")!.style.opacity = String(
      light.warm,
    );
    root.querySelector("[data-journey-clock]")!.textContent = light.label;
    controls();
    raf = requestAnimationFrame(tick);
  };
  page.dataset.fog = "true";
  layout();
  paintFog();
  controls();
  raf = requestAnimationFrame(tick);
  return dispose;
}
