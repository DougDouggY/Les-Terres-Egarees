import atlas from "../assets/ui/world-journey-map.webp?url";
import fogArt from "../assets/ui/world-journey-fog.webp?url";
import wolf from "../assets/ui/lobby-pawns/wolf.png?url";
import bear from "../assets/ui/lobby-pawns/bear.png?url";
import {
  WorldJourney,
  landingApproach,
  worldStops,
  worldDistance,
  chapterRoute,
  maelysCave,
  journeyLight,
  type WorldPoint,
} from "../data/world-journey";
export type CampaignLeg =
  "c1-title" | "c2-title" | "c2-camp-arrival" | "c3-arrival";
export function campaignRoute(leg: CampaignLeg): WorldPoint[] {
  return leg === "c3-arrival"
    ? chapterRoute(2, 3)
    : leg === "c1-title"
      ? chapterRoute(0, 1)
      : leg === "c2-title"
        ? [worldStops[1], { x: 0.2, y: 0.46 }, maelysCave]
        : [maelysCave, { x: 0.25, y: 0.39 }, worldStops[2]];
}
export async function showCampaignJourney(
  root: HTMLElement,
  leg: CampaignLeg,
  done: () => void,
  isCurrent: () => boolean = () => true,
) {
  const images = await Promise.all(
    [atlas, fogArt, wolf, bear].map(
      (src) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = src;
        }),
    ),
  );
  if (!isCurrent()) return;
  const route = campaignRoute(leg),
    j = new WorldJourney();
  j.position = { ...route[0] };
  j.trail = [...landingApproach, ...chapterRoute(0, 1)];
  if (leg === "c1-title") j.trail = [...landingApproach];
  if (leg === "c2-camp-arrival") j.trail.push(...campaignRoute("c2-title"));
  if (leg === "c3-arrival")
    j.trail.push(
      ...campaignRoute("c2-title"),
      ...campaignRoute("c2-camp-arrival"),
    );
  j.followPath(route.slice(1));
  const routeLength = route
    .slice(1)
    .reduce(
      (total, point, index) => total + worldDistance(route[index], point),
      0,
    );
  let travelled = 0;
  root.innerHTML =
    '<main class="campaign-journey"><canvas aria-label="Voyage sur la carte du monde"></canvas><footer><p>Le groupe poursuit sa route…</p><button data-world-continue disabled>Continuer</button></footer><button data-world-fog>Brume</button></main>';
  const page = root.querySelector<HTMLElement>(".campaign-journey")!,
    canvas = page.querySelector("canvas")!,
    ctx = canvas.getContext("2d")!,
    b = page.querySelector<HTMLButtonElement>("[data-world-continue]")!;
  let last = performance.now(),
    raf = 0,
    zoom = 2.9,
    fog = true,
    drag: { x: number; y: number } | undefined,
    pan = { x: 0, y: 0 };
  const mask = document.createElement("canvas");
  mask.width = images[0].width;
  mask.height = images[0].height;
  const f = mask.getContext("2d")!;
  let painted = -1;
  const tick = (now: number) => {
    if (!page.isConnected) return;
    const dt = (now - last) / 1000;
    last = now;
    const previous = { ...j.position };
    j.update(dt, 0.65);
    travelled += worldDistance(previous, j.position);
    const dpr = Math.min(2, devicePixelRatio);
    const w = innerWidth,
      h = innerHeight;
    if (canvas.width !== Math.round(w * dpr))
      canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr))
      canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const iw = images[0].width,
      ih = images[0].height;
    const scale = Math.max(w / iw, h / ih) * zoom;
    const ox = w / 2 - j.position.x * iw * scale + pan.x,
      oy = h / 2 - j.position.y * ih * scale + pan.y;
    ctx.drawImage(images[0], ox, oy, iw * scale, ih * scale);
    if (fog) {
      if (painted !== j.trail.length) {
        painted = j.trail.length;
        f.globalCompositeOperation = "source-over";
        f.clearRect(0, 0, iw, ih);
        f.drawImage(images[1], 0, 0, iw, ih);
        f.globalCompositeOperation = "destination-out";
        for (const p of j.trail) {
          const r = iw * 0.065,
            g = f.createRadialGradient(
              p.x * iw,
              p.y * ih,
              r * 0.3,
              p.x * iw,
              p.y * ih,
              r,
            );
          g.addColorStop(0, "#000");
          g.addColorStop(1, "#0000");
          f.fillStyle = g;
          f.fillRect(p.x * iw - r, p.y * ih - r, r * 2, r * 2);
        }
      }
      ctx.drawImage(mask, ox, oy, iw * scale, ih * scale);
    }
    const hour =
      leg === "c3-arrival"
        ? j.moving
          ? 22 + 14 * Math.min(1, travelled / routeLength)
          : 36
        : leg === "c1-title"
          ? 22
          : 10;
    if (leg === "c3-arrival") page.dataset.hour = String(Math.floor(hour % 24));
    const light = journeyLight(hour);
    ctx.fillStyle = `rgba(5,15,37,${light.night * 0.45})`;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) {
      const size = 76;
      ctx.drawImage(
        images[i + 2],
        w / 2 + pan.x + (i === 0 ? -37 : 7),
        h / 2 + pan.y - size * 0.75,
        size * 0.65,
        size,
      );
    }
    page.dataset.moving = String(j.moving);
    page.dataset.leg = leg;
    if (!j.moving) {
      b.disabled = false;
      page.querySelector("p")!.textContent =
        leg === "c2-title"
          ? "Le refuge de Maëlys est proche."
          : leg === "c2-camp-arrival"
            ? "Le camp du Royaume se dessine devant vous."
            : leg === "c3-arrival"
              ? "Midi · Le château oublié est devant vous."
              : "Une rencontre interrompt votre marche.";
    }
    raf = requestAnimationFrame(tick);
  };
  b.onclick = () => {
    if (b.disabled) return;
    cancelAnimationFrame(raf);
    done();
  };
  page.querySelector<HTMLButtonElement>("[data-world-fog]")!.onclick = () =>
    (fog = !fog);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom = Math.max(1.3, Math.min(5, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
  };
  canvas.onpointerdown = (e) => {
    drag = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag) pan = { x: e.clientX - drag.x, y: e.clientY - drag.y };
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drag = undefined);
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
