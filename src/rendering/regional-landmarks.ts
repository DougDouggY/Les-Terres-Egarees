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
export function regionalWholeSilhouettes(
  c: CanvasRenderingContext2D,
  cells: Cell[],
  regional: HTMLImageElement,
  localProps: HTMLImageElement,
  width: number,
  height: number,
) {
  const trees = [0, 1].map((index) => {
    const original = completeFrame(localProps, index),
      a = document.createElement("canvas");
    a.width = original.width;
    a.height = original.height;
    const tc = a.getContext("2d")!;
    tc.drawImage(original, 0, 0);
    const pixels = tc.getImageData(0, 0, a.width, a.height);
    // Match the regional woodland greens; retain the original brown trunks.
    for (let i = 0; i < pixels.data.length; i += 4) {
      const r = pixels.data[i],
        g = pixels.data[i + 1],
        b = pixels.data[i + 2];
      if (pixels.data[i + 3] && g > r * 0.86 && g > b * 1.25) {
        pixels.data[i] = r * 0.65;
        pixels.data[i + 1] = g * 0.82;
        pixels.data[i + 2] = b * 0.72;
      }
    }
    tc.putImageData(pixels, 0, 0);
    return a;
  });
  const stamps: {
    im: CanvasImageSource;
    x: number;
    y: number;
    w: number;
    h: number;
    foot: number;
  }[] = [];
  for (const cell of cells)
    if (cell.terrain === "forest") {
      for (let i = 0; i < 4; i++) {
        let n =
          Math.imul(cell.x + 17, 374761393) ^
          Math.imul(cell.y + 71, 668265263) ^
          Math.imul(i + 11, 1274126177);
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        n = (n ^ (n >>> 16)) >>> 0;
        const im = trees[n % 2],
          h = 48 + (n % 15),
          w = (h * im.width) / im.height;
        const dx = (i % 2 ? 44 : 18) + (n % 21) - 10,
          dy = (i < 2 ? 36 : 62) + ((n >>> 4) % 13) - 6;
        const x = cell.x * 64 + Math.max(w / 2 + 1, Math.min(63 - w / 2, dx));
        const foot = Math.min(height * 64 - 1, cell.y * 64 + dy);
        stamps.push({ im, x: x - w / 2, y: Math.max(1, foot - h), w, h, foot });
      }
    }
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
/** Whole nine-cell landmark: timber enclosure, visible gate and intact buildings. */
export function villagePalisade(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  objects: HTMLImageElement,
) {
  c.save();
  c.translate(x, y);
  const stake = (xx: number, base: number, h = 23) => {
    c.beginPath();
    c.moveTo(xx, base);
    c.lineTo(xx, base - h + 5);
    c.lineTo(xx + 3, base - h);
    c.lineTo(xx + 6, base - h + 5);
    c.lineTo(xx + 6, base);
    c.closePath();
    const g = c.createLinearGradient(xx, 0, xx + 6, 0);
    g.addColorStop(0, "#4f3520");
    g.addColorStop(0.35, "#a98753");
    g.addColorStop(0.7, "#73512c");
    g.addColorStop(1, "#382d1d");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = "#342d1e";
    c.lineWidth = 0.6;
    c.stroke();
    c.strokeStyle = "#d1b27966";
    c.beginPath();
    c.moveTo(xx + 2, base - h + 6);
    c.lineTo(xx + 2, base - 2);
    c.stroke();
  };
  const beam = (xx: number, yy: number, w: number) => {
    c.fillStyle = "#47351f";
    c.fillRect(xx, yy, w, 4);
    c.fillStyle = "#ae8e59";
    c.fillRect(xx, yy, w, 1);
  };
  // Thin side walls stay inside the 3×3 footprint; no rotated horizontal stakes.
  for (const xx of [6, 180]) {
    c.fillStyle = "#6a4d2d";
    c.fillRect(xx, 26, 7, 155);
    c.fillStyle = "#bc9b61";
    c.fillRect(xx, 26, 2, 155);
    for (let yy = 29; yy < 181; yy += 12) {
      c.fillStyle = "#352d1b";
      c.fillRect(xx, yy, 7, 2);
    }
  }
  for (let xx = 8; xx < 182; xx += 7) stake(xx, 38, 23);
  beam(8, 28, 176);
  for (const [a, b] of [
    [8, 75],
    [120, 182],
  ]) {
    for (let xx = a; xx < b; xx += 7) stake(xx, 187, 25);
    beam(a, 177, b - a + 2);
  }
  // Existing open timber gate, including its complete lintel and posts.
  c.drawImage(
    objects,
    (objects.width * 3) / 4,
    objects.height / 4,
    objects.width / 4,
    objects.height / 4,
    75,
    144,
    46,
    46,
  );
  c.restore();
}
