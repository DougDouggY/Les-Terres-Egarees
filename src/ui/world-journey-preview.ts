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
} from "../data/world-journey";
import "./world-journey-preview.css";
export async function openWorldJourney(root: HTMLElement, back: () => void) {
  const clouds = new Image();
  clouds.src = fogTexture;
  await clouds.decode();
  const journey = new CooperativeWorldJourney();
  root.innerHTML = `<main class="journey-preview"><header><button data-journey-back>← Accueil</button><h1>Carte du monde · test</h1><label><input type="checkbox" data-journey-fog checked> Brume</label><label>Vitesse <select data-journey-speed><option value="0.5">×0,5</option><option value="1" selected>×1</option><option value="2">×2</option><option value="4">×4</option><option value="8">×8</option></select></label></header><nav class="journey-chapters" aria-label="Chapitres du voyage">${worldStops.map((s, i) => `<button data-journey-to="${i}" aria-label="${s.id === "prologue" ? "Prologue" : `Chapitre ${s.label}${s.optional ? " facultatif" : ""}`}">${s.label}</button>`).join("")}</nav><section class="journey-scroll" aria-label="Carte ancienne : glisser pour déplacer, molette pour zoomer"><div class="journey-art"><img class="journey-atlas" src="${atlas}" alt="Carte ancienne des terres, des ports, du détroit et du pont" draggable="false"><svg class="journey-routes" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${[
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
    )}</svg><canvas class="journey-fog" aria-hidden="true"></canvas><div class="journey-markers">${worldStops.map((s, i) => `<button class="journey-node" data-journey-pin="${i}" data-journey-to="${i}" style="left:${s.x * 100}%;top:${s.y * 100}%;--label-x:${s.labelOffset?.[0] ?? 0}px;--label-y:${s.labelOffset?.[1] ?? 0}px" aria-label="${s.id === "prologue" ? "Prologue" : `Chapitre ${s.label}`}">${s.label}</button>`).join("")}</div>${[wolf, bear].map((src, i) => `<div class="journey-banner journey-party-${i}" data-party="${i === 0 ? "wolf" : "bear"}" role="img" aria-label="Groupe ${i === 0 ? "du loup" : "de l’ours"}"><img src="${src}" alt="" draggable="false"></div>`).join("")}</div></section><footer><div><button data-journey-prev>Précédent</button><button data-journey-next>Suivant</button><button data-journey-all>Tout le trajet</button><button data-journey-pause disabled>Pause</button><button data-journey-reset>Recommencer</button></div><p data-journey-status role="status">Prologue</p><div class="journey-zoom"><button data-journey-zoom="-1" aria-label="Dézoomer">−</button><button data-journey-fit>Ajuster</button><button data-journey-zoom="1" aria-label="Zoomer">+</button></div></footer></main>`;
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
    ratio = 1586 / 992;
  const canvasSize = () => {
    fog.width = mask.width = 1586;
    fog.height = mask.height = 992;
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
    art.style.width = `${Math.max(260, Math.min(scroll.clientWidth - 24, (scroll.clientHeight - 24) * ratio)) * zoom}px`;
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
      token = `${journey.reached}:${journey.destination}:${moving}:${journey.paused}:${fogToggle.checked}`;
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
        if (b.hasAttribute("data-journey-pin"))
          b.hidden = fogToggle.checked && !journey.revealed(worldStops[index]);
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
    root.querySelector("[data-journey-status]")!.textContent = moving
      ? `${worldStops[journey.reached].label} → ${worldStops[journey.destination].label}${journey.paused ? " · Pause" : ""}`
      : journey.reached === 0
        ? "Prologue"
        : `Chapitre ${worldStops[journey.reached].label}`;
    page.dataset.chapter = worldStops[journey.reached].id;
    page.dataset.moving = String(moving);
    page.dataset.explored = String(journey.trail.length);
    page.dataset.separated = String(journey.separated);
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
