import type { Cell } from "../game/types";

const TILE = 64;
type Ground = "grass" | "road" | "water";
type Vertex = { x: number; y: number; value: number };

// Marching triangles on the dual grid of cell centres. Adjacent squares share
// their exact edge crossings. An ambiguous pair of diagonal neighbours joins
// through the centre, so a diagonal track has a real, continuous surface.
function contour(
  cells: readonly Cell[],
  width: number,
  height: number,
  terrain: Ground,
  threshold: number,
) {
  const path = new Path2D();
  const sample = (x: number, y: number): Vertex => ({
    x: (x + 0.5) * TILE,
    y: (y + 0.5) * TILE,
    value:
      cells[
        Math.max(0, Math.min(height - 1, y)) * width +
          Math.max(0, Math.min(width - 1, x))
      ].terrain === terrain
        ? 1
        : -1,
  });
  const point = (a: Vertex, b: Vertex) => {
    const weight = (threshold - a.value) / (b.value - a.value);
    const x = a.x + (b.x - a.x) * weight;
    const y = a.y + (b.y - a.y) * weight;
    // Small world-anchored variation on the seam, shared by every polygon.
    return {
      x: x + 2.8 * Math.sin(x * 0.081 + y * 0.063),
      y: y + 2.8 * Math.sin(x * 0.047 - y * 0.091),
    };
  };
  for (let y = -1; y < height; y++) {
    for (let x = -1; x < width; x++) {
      const corners = [
        sample(x, y),
        sample(x + 1, y),
        sample(x + 1, y + 1),
        sample(x, y + 1),
      ];
      const mask = corners.reduce(
        (bits, corner, i) => bits | (corner.value > 0 ? 1 << i : 0),
        0,
      );
      if (!mask) continue;
      if (mask === 15) {
        const { x, y } = corners[0];
        path.rect(x, y, TILE, TILE);
        continue;
      }
      const center = {
        x: (x + 1) * TILE,
        y: (y + 1) * TILE,
        value:
          mask === 5 || mask === 10
            ? 0.32
            : corners.reduce((sum, corner) => sum + corner.value, 0) / 4,
      };
      for (let i = 0; i < 4; i++) {
        const triangle = [corners[i], corners[(i + 1) % 4], center];
        // Clip the triangle to the positive side of the contour.
        const polygon: { x: number; y: number }[] = [];
        for (let k = 0; k < 3; k++) {
          const a = triangle[k];
          const b = triangle[(k + 1) % 3];
          const inside = a.value >= threshold;
          if (inside) polygon.push(a);
          if (inside !== b.value >= threshold) polygon.push(point(a, b));
        }
        if (!polygon.length) continue;
        path.moveTo(polygon[0].x, polygon[0].y);
        for (const { x, y } of polygon.slice(1)) path.lineTo(x, y);
        path.closePath();
      }
    }
  }
  return path;
}

export function paintCampAutotiling(
  ctx: CanvasRenderingContext2D,
  cells: readonly Cell[],
  width: number,
  height: number,
  texture: (index: number) => HTMLCanvasElement,
) {
  // Adjacent materials are composed in a stable order: earth below banks and water.
  const grass = ctx.createPattern(texture(0), "repeat")!;
  const earth = ctx.createPattern(texture(2), "repeat")!;
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, width * TILE, height * TILE);
  for (const [terrain, threshold, pattern] of [
    ["road", 0.14, earth],
    ["water", -0.22, earth],
    ["water", 0.12, ctx.createPattern(texture(4), "repeat")!],
  ] as const) {
    ctx.fillStyle = pattern;
    ctx.fill(contour(cells, width, height, terrain, threshold));
  }
}
