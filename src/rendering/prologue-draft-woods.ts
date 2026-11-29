import type { Cell } from "../game/types";
/** Approved prologue canopy renderer with an explicit board; never swaps the active map. */
export function paintPrologueDraftWoods(
  ctx: CanvasRenderingContext2D,
  atlas: HTMLImageElement,
  map: Cell[],
  width: number,
) {
  const cell = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < map.length / width
      ? map[y * width + x]
      : undefined;
  const isWood = (c: Cell | undefined) =>
    c?.terrain === "forest" || c?.terrain === "tree";
  const woodNeighbors = (c: Cell) =>
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].map(([dx, dy]) => isWood(cell(c.x + dx, c.y + dy)));
  const cache = new Map<number, HTMLCanvasElement>();
  const canopy = (index: number) => {
    let tile = cache.get(index);
    if (tile) return tile;
    tile = document.createElement("canvas");
    tile.width = tile.height = 128;
    const t = tile.getContext("2d")!;
    t.drawImage(
      atlas,
      ((index % 8) * atlas.width) / 8,
      (Math.floor(index / 8) * atlas.height) / 4,
      atlas.width / 8,
      atlas.height / 4,
      0,
      0,
      128,
      128,
    );
    t.globalCompositeOperation = "destination-in";
    t.save();
    t.translate(64, 65);
    t.scale(1, 0.94);
    const mask = t.createRadialGradient(0, 0, 30, 0, 0, 62);
    mask.addColorStop(0, "white");
    mask.addColorStop(0.55, "white");
    mask.addColorStop(1, "#ffffff00");
    t.fillStyle = mask;
    t.beginPath();
    t.arc(0, 0, 62, 0, Math.PI * 2);
    t.fill();
    t.restore();
    cache.set(index, tile);
    return tile;
  };
  const patches: { x: number; y: number; size: number; index: number }[] = [];
  for (const c of map.filter(isWood)) {
    const dense = c.terrain === "tree";
    const index = dense
      ? (c.x + c.y) % 2
        ? 6
        : 22
      : [5, 21, 30][(c.x * 7 + c.y) % 3];
    patches.push({
      x: c.x * 32 + 16,
      y: c.y * 32 + 16,
      size: dense ? 32 : 30,
      index,
    });
    const n = woodNeighbors(c);
    if (n[1])
      patches.push({ x: (c.x + 1) * 32, y: c.y * 32 + 16, size: 24, index });
    if (n[2])
      patches.push({ x: c.x * 32 + 16, y: (c.y + 1) * 32, size: 24, index });
    // Fill four-way joins without extending into a grass cell at concave corners.
    if (n[1] && n[2] && isWood(cell(c.x + 1, c.y + 1)))
      patches.push({ x: (c.x + 1) * 32, y: (c.y + 1) * 32, size: 24, index });
  }
  patches
    .sort((a, b) => a.y - b.y)
    .forEach((p) =>
      ctx.drawImage(
        canopy(p.index),
        p.x - p.size / 2,
        p.y - p.size / 2,
        p.size,
        p.size,
      ),
    );
}
