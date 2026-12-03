import official from "../assets/tactical/official-advanced-layouts.json";
const atlasLayouts = { ...baseAtlasLayouts, ...official.layouts };
const combatAnchors = { ...baseCombatAnchors, ...official.anchors };
import { steelWeaponSource } from "./weapon-material";
import { resourceScale } from "./geometry";
import { groundedIdle, idleBreath } from "./idle-motion";
import baseAtlasLayouts from "../assets/tactical/atlas-layout.json";
import baseCombatAnchors from "../assets/tactical/combat-anchors.json";
import { visualClasses } from "./visual-classes";
import { recoloredImage, recolorSettings } from "./recolor";
import {
  colorForUnit,
  colorForOwner,
  type TeamColor,
  type TeamColors,
} from "../game/team-colors";
import type { Unit } from "../game/types";
import { unitClass, activeWeapon, visualState, classes } from "../game/classes";
import {
  buildSpriteCatalog,
  findProfile,
  profileKey,
  resolveClip,
  type Clip,
  type SpriteProfile,
} from "./catalog";
// Adding a *.sprite.json descriptor registers its clips for both the game and the gallery.
const descriptions = import.meta.glob("../assets/tactical/**/*.sprite.json", {
  eager: true,
  import: "default",
});
export const spriteCatalog = buildSpriteCatalog(Object.values(descriptions));
for (const p of spriteCatalog.profiles)
  if (!visualClasses[p.classId])
    spriteCatalog.errors.push(`Classe non configurée : ${p.classId}`);
spriteCatalog.profiles = spriteCatalog.profiles.filter(
  (p) => !!visualClasses[p.classId],
);
export const looseSpriteFiles = import.meta.glob(
  "../assets/tactical/**/*.{png,webp}",
  { eager: true, query: "?url", import: "default" },
) as Record<string, string>;
export function unitSpriteProfile(u: Unit) {
  // Explicit visual-only enemy skins retain their identity on map and in battle.
  // A change of equipment/state invalidates a stale binding rather than showing
  // an old weapon or human form on a transformed actor.
  const bound =
    u.combatSkinId &&
    spriteCatalog.profiles.find((p) => profileKey(p) === u.combatSkinId);
  if (
    bound &&
    bound.equipment === activeWeapon(u).visual &&
    bound.state === visualState(u)
  )
    return bound.gender === "any"
      ? (findProfile(
          spriteCatalog.profiles,
          bound.classId,
          u.gender ?? "male",
          bound.equipment,
          bound.state,
        ) ?? bound)
      : bound;
  const exact = findProfile(
    spriteCatalog.profiles,
    unitClass(u).id,
    u.gender ?? "male",
    activeWeapon(u).visual,
    visualState(u),
  );
  if (exact) return exact;
}
export function unitVisualNote(u: Unit) {
  const p = unitSpriteProfile(u);
  if (!p) return "Sprite indisponible";
  if (u.combatSkinId === profileKey(p)) return "";
  return p.classId !== u.classId
    ? `Sprite ${u.bearForm ? "ours" : unitClass(u).name} manquant · aucune substitution de personnage`
    : "";
}
const images = new Map<string, HTMLImageElement>();
export function spriteImage(source: string) {
  let img = images.get(source);
  if (!img) {
    img = new Image();
    img.src =
      looseSpriteFiles["../assets/" + source] ??
      import.meta.env.BASE_URL + source.replace(/^\//, "");
    images.set(source, img);
  }
  return img;
}
// Keep small tactical silhouettes, rather than recoloring whole combat atlases
// again when a large roster exceeds the shared 64 MiB atlas cache.
const tacticalFrames = new Map<string, HTMLCanvasElement>();
let tacticalFrameBytes = 0;
const maskedFrames = new WeakMap<object, Map<string, HTMLCanvasElement>>();
function extractedFrame(
  source: HTMLImageElement | HTMLCanvasElement,
  rect: { x: number; y: number; width: number; height: number },
  runs: number[][],
) {
  let cache = maskedFrames.get(source as object);
  if (!cache) {
    cache = new Map();
    maskedFrames.set(source as object, cache);
  }
  const key = [rect.x, rect.y, rect.width, rect.height].join(":");
  let canvas = cache.get(key);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  canvas.width = rect.width;
  canvas.height = rect.height;
  const c = canvas.getContext("2d")!;
  c.beginPath();
  for (const [x, y, w] of runs) c.rect(x - rect.x, y - rect.y, w, 1);
  c.clip();
  c.drawImage(
    source,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    0,
    0,
    rect.width,
    rect.height,
  );
  cache.set(key, canvas);
  return canvas;
}
/** A battle keeps this prepared image alive until its scene ends, even if
 * gallery/map activity evicts the global recoloration LRU in the meantime. */
export function prepareSpriteSource(c: Clip, color?: TeamColor) {
  const img = spriteImage(c.source);
  if (!img.complete || !img.naturalWidth) return undefined;
  let source: HTMLImageElement | HTMLCanvasElement = img;
  if (color && c.recolor) {
    try {
      source = recoloredImage(
        img,
        color,
        c.recolorEdges,
        c.recolor === "blue" ? 215 : undefined,
        c.source.startsWith("tactical/combat-v4-official-advanced-") ||
          c.source.startsWith("tactical/combat-v4-north-refresh-") ||
          c.source.startsWith("tactical/combat-v4-knight-refresh-") ||
          c.source.startsWith("tactical/combat-v4-refinements-") ||
          c.source === "tactical/combat-v4-pillarde-axe-v3.png" ||
          c.source === "tactical/novice-refresh-squire.png" ||
          c.source === "tactical/novice-refresh-young-viking.png",
      );
    } catch (error) {
      console.warn(
        "Recoloration indisponible, source du même skin conservée",
        c.source,
        error,
      );
    }
  }
  return steelWeaponSource(source, c.source);
}
export function drawResourceFrame(
  ctx: CanvasRenderingContext2D,
  p: SpriteProfile | undefined,
  animation: string,
  index: number,
  x: number,
  y: number,
  width: number,
  height: number,
  pixelArt = false,
  color?: TeamColor,
  scaleMode: "fit" | "world" = "fit",
  placement?: {
    idleTime?: number;
    anchorX?: number;
    ground?: number;
    scale?: number;
    maskRuns?: number[][];
    preparedImage?: HTMLImageElement | HTMLCanvasElement;
  },
) {
  const c = resolveClip(p, animation);
  if (!c) return false;
  const img = spriteImage(c.source);
  if (!img.complete || !img.naturalWidth) return false;
  const sw = img.naturalWidth / c.columns,
    sh = img.naturalHeight / c.rows,
    indexInClip =
      animation === "idle" &&
      placement?.idleTime !== undefined &&
      groundedIdle(p)
        ? 0
        : c.loop === false
          ? Math.max(0, Math.min(c.frames.length - 1, index))
          : ((index % c.frames.length) + c.frames.length) % c.frames.length,
    column = c.cells?.[indexInClip]?.column ?? c.frames[indexInClip],
    left = Math.round(column * sw),
    sourceRow = c.cells?.[indexInClip]?.row ?? c.row,
    top = Math.round(sourceRow * sh);
  ctx.save();
  ctx.imageSmoothingEnabled = !pixelArt;
  if (
    animation === "idle" &&
    placement?.idleTime !== undefined &&
    groundedIdle(p)
  ) {
    const breath = idleBreath(placement.idleTime);
    const ground = y + height * (scaleMode === "world" ? 0.96 : 0.9);
    const centre = x + width / 2;
    ctx.translate(centre, ground);
    ctx.transform(1, 0, breath.lean, breath.height, 0, 0);
    ctx.translate(-centre, -ground);
  }
  const layout = (
    atlasLayouts as Record<
      string,
      {
        frames: {
          row: number;
          column: number;
          x: number;
          y: number;
          width: number;
          height: number;
          ground: number;
          anchorX: number;
          bodyGround?: number;
        }[];
      }
    >
  )[c.source];
  const rect = layout?.frames.find(
    (f) => f.row === sourceRow && f.column === column,
  );
  if (rect) {
    const scale =
      placement?.scale ??
      resourceScale(p!, c, width, height, scaleMode, indexInClip);
    const dx =
        x + width / 2 + (rect.x - (placement?.anchorX ?? rect.anchorX)) * scale,
      dy =
        y +
        height * (scaleMode === "world" ? 0.96 : 0.9) +
        (rect.y -
          (placement?.ground ?? rect.bodyGround ?? rect.y + rect.height)) *
          scale;
    // The same isolated silhouette is used in combat, gallery and map previews.
    // V3 source atlases can contain faint matte noise outside the actual figure.
    const runs =
      placement?.maskRuns ??
      (/^tactical\/combat-v[34]-/.test(c.source)
        ? (
            combatAnchors as Record<
              string,
              Record<string, { maskRuns?: number[][] }>
            >
          )[c.source]?.[`${sourceRow}:${column}`]?.maskRuns
        : undefined);
    const frameKey =
      !placement?.preparedImage && !placement?.maskRuns
        ? JSON.stringify([
            c.source,
            color,
            c.recolor,
            c.recolorEdges,
            rect.x,
            rect.y,
            rect.width,
            rect.height,
            recolorSettings(),
          ])
        : undefined;
    let masked = frameKey ? tacticalFrames.get(frameKey) : undefined;
    let source: HTMLImageElement | HTMLCanvasElement | undefined;
    if (masked && frameKey) {
      tacticalFrames.delete(frameKey);
      tacticalFrames.set(frameKey, masked);
    } else {
      source = placement?.preparedImage ?? prepareSpriteSource(c, color);
      if (!source) {
        ctx.restore();
        return false;
      }
      masked = runs?.length ? extractedFrame(source, rect, runs) : undefined;
      if (frameKey) {
        const compact = document.createElement("canvas");
        compact.width = rect.width;
        compact.height = rect.height;
        compact
          .getContext("2d")!
          .drawImage(
            masked ?? source,
            masked ? 0 : rect.x,
            masked ? 0 : rect.y,
            rect.width,
            rect.height,
            0,
            0,
            rect.width,
            rect.height,
          );
        masked = compact;
        tacticalFrames.set(frameKey, compact);
        tacticalFrameBytes += compact.width * compact.height * 4;
        while (
          tacticalFrameBytes > 16 * 1024 * 1024 &&
          tacticalFrames.size > 1
        ) {
          const [key, old] = tacticalFrames.entries().next().value!;
          tacticalFrames.delete(key);
          tacticalFrameBytes -= old.width * old.height * 4;
        }
      }
    }
    ctx.drawImage(
      masked ?? source!,
      masked ? 0 : rect.x,
      masked ? 0 : rect.y,
      rect.width,
      rect.height,
      dx,
      dy,
      rect.width * scale,
      rect.height * scale,
    );
  } else {
    const source = placement?.preparedImage ?? prepareSpriteSource(c, color);
    if (!source) {
      ctx.restore();
      return false;
    }
    ctx.drawImage(
      source,
      left,
      top,
      Math.round((column + 1) * sw) - left,
      Math.round((sourceRow + 1) * sh) - top,
      x,
      y,
      width,
      height,
    );
  }
  ctx.restore();
  return true;
}
export function resourceStatus(
  p: SpriteProfile | undefined,
  animation: string,
) {
  const c = resolveClip(p, animation);
  if (!c) return "missing";
  const img = spriteImage(c.source);
  return img.complete ? (img.naturalWidth ? "ready" : "broken") : "loading";
}

/** Decode and recolor before starting a one-shot timeline, so first use cannot skip poses. */
export async function warmSprites(
  units: Unit[],
  colors: TeamColors | undefined,
  animations: string[],
) {
  const requests = units.map((unit) => ({
    unit,
    profile: unitSpriteProfile(unit),
  }));
  const sources = new Set<string>();
  for (const { profile } of requests)
    for (const name of animations) {
      const c = resolveClip(profile, name);
      if (c) sources.add(c.source);
    }
  await Promise.all(
    Array.from(sources).map((source) =>
      spriteImage(source)
        .decode()
        .catch(() => {}),
    ),
  );
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  for (const { unit, profile } of requests)
    for (const name of animations)
      for (
        let frame = 0;
        frame < (resolveClip(profile, name)?.frames.length ?? 0);
        frame++
      )
        drawResourceFrame(
          ctx,
          profile,
          name,
          frame,
          0,
          0,
          64,
          64,
          true,
          colorForUnit(colors, unit),
          "world",
        );
}
