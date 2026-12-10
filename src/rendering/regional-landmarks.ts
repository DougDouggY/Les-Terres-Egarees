import { FOREST_CROP } from "../data/compact-forest-map";
import type { Cell } from "../game/types";
const crops = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement>>();
/** Trim alpha margins only, never the subject: used for complete tree silhouettes. */
export function completeFrame(
  image: HTMLImageElement,
  index: number,
  columns = 4,
  rows = 4,
) {
  let frames = crops.get(image);
  if (!frames) {
    frames = new Map();
    crops.set(image, frames);
  }
  if (frames.has(index)) return frames.get(index)!;
  const a = document.createElement("canvas");
  a.width = image.width / columns;
  a.height = image.height / rows;
  const c = a.getContext("2d")!;
  c.drawImage(
    image,
    (index % columns) * a.width,
    Math.floor(index / columns) * a.height,
    a.width,
    a.height,
    0,
    0,
    a.width,
    a.height,
  );
  const rgba = c.getImageData(0, 0, a.width, a.height).data;
  let left = a.width,
    top = a.height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < a.height; y++)
    for (let x = 0; x < a.width; x++)
      if (rgba[(y * a.width + x) * 4 + 3] > 16) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + 1);
        bottom = Math.max(bottom, y + 1);
      }
  const out = document.createElement("canvas");
  out.width = Math.max(1, right - left);
  out.height = Math.max(1, bottom - top);
  out
    .getContext("2d")!
    .drawImage(
      a,
      left,
      top,
      out.width,
      out.height,
      0,
      0,
      out.width,
      out.height,
    );
  frames.set(index, out);
  return out;
}
export function regionalMountainSilhouettes(
  c: CanvasRenderingContext2D,
  cells: Cell[],
  regional: HTMLImageElement,
  width: number,
  height: number,
) {
  const stamps: {
    im: CanvasImageSource;
    x: number;
    y: number;
    w: number;
    h: number;
    foot: number;
  }[] = [];
  // Keep the existing painted mountains. Remove connected grass around the
  // whole illustration, rather than cutting ridgelines with a terrain mask.
  const mountain = document.createElement("canvas");
  mountain.width = mountain.height = 128;
  const mc = mountain.getContext("2d")!;
  mc.drawImage(regional, 896, 0, 128, 128, 0, 0, 128, 128);
  const pixels = mc.getImageData(0, 0, 128, 128),
    rgba = pixels.data,
    seen = new Uint8Array(128 * 128),
    queue: number[] = [];
  const visit = (k: number) => {
    if (k < 0 || k >= seen.length || seen[k]) return;
    seen[k] = 1;
    const j = k * 4;
    if (rgba[j + 1] > rgba[j] * 1.015 && rgba[j + 1] > rgba[j + 2] * 1.08)
      queue.push(k);
  };
  for (let i = 0; i < 128; i++) {
    visit(i);
    visit(127 * 128 + i);
    visit(i * 128);
    visit(i * 128 + 127);
  }
  for (let n = 0; n < queue.length; n++) {
    const k = queue[n];
    rgba[k * 4 + 3] = 0;
    if (k % 128) visit(k - 1);
    if (k % 128 < 127) visit(k + 1);
    visit(k - 128);
    visit(k + 128);
  }
  mc.putImageData(pixels, 0, 0);
  if (width === FOREST_CROP.width && height === FOREST_CROP.height) {
    for (const cell of cells)
      if (cell.terrain === "rock")
        c.drawImage(mountain, cell.x * 64, cell.y * 64, 64, 64);
    return;
  }
  for (const cell of cells)
    if (
      cell.terrain === "rock" &&
      cell.y % 3 === 1 &&
      (cell.x + (Math.floor(cell.y / 3) % 2)) % 3 === 0
    ) {
      for (const size of [224, 160, 112, 64]) {
        const x = Math.max(
          1,
          Math.min(width * 64 - size - 1, cell.x * 64 + 32 - size / 2),
        );
        const y = Math.max(
          1,
          Math.min(height * 64 - size - 1, cell.y * 64 + 72 - size),
        );
        let clear = true;
        for (
          let yy = Math.floor(y / 64);
          yy <= Math.floor((y + size - 1) / 64);
          yy++
        )
          for (
            let xx = Math.floor(x / 64);
            xx <= Math.floor((x + size - 1) / 64);
            xx++
          ) {
            if (
              ["road", "stairs", "water", "village"].includes(
                cells[yy * width + xx]?.terrain,
              )
            )
              clear = false;
          }
        if (!clear) continue;
        stamps.push({ im: mountain, x, y, w: size, h: size, foot: y + size });
        break;
      }
    }
  stamps
    .sort((a, b) => a.foot - b.foot || a.x - b.x)
    .forEach((p) => c.drawImage(p.im, p.x, p.y, p.w, p.h));
}
