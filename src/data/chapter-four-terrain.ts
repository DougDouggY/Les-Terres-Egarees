import { buildPlan, createPlanState } from "./plan-maps";
import { buildCastleExperimentPlan } from "../rendering/castle-experiment-layout";
import type { TerrainDraft } from "./future-terrain-maps";
import type { MilitaryCamp, MilitaryProp } from "./kingdom-camp-military";
import type { Cell } from "../game/types";
export type ChapterFourTerrain = {
  scale: "close" | "regional";
  cells: Cell[];
  villages: {
    id: string;
    x: number;
    y: number;
    w: 3;
    h: 3;
    entrance: [number, number];
  }[];
  castleCrop?: { sourceY: number; rows: number };
  outdoor?: MilitaryCamp;
  cart?: { x: number; y: number; w: number; h: number };
};
/** Graphical drafts only. No faction assignment, spawns, inventory or objectives. */
export function chapterFourTerrains(): TerrainDraft[] {
  const make = (
    id: TerrainDraft["id"],
    title: string,
    width: number,
    height: number,
    scale: ChapterFourTerrain["scale"],
  ): TerrainDraft => ({
    id,
    title,
    atlas: id === "supplies" ? "wilds" : "castle",
    width,
    height,
    tiles: Array(width * height).fill(0),
    blocked: Array(width * height).fill(false),
    start: id === "supplies" ? [4, 34] : [21, 10],
    destination: id === "supplies" ? [43, 5] : [21, 37],
    chapterFour: {
      scale,
      villages: [],
      cells: Array.from({ length: width * height }, (_, k): Cell => ({
        x: k % width,
        y: Math.floor(k / width),
        terrain: "grass",
        tile: 0,
        cost: 1,
        walk: true,
        defense: 0,
        opaque: false,
        base: "grass",
      })),
    },
  });
  const defense = make(
    "castle-approach",
    "Chapitre IV · Défense du château · La première nuit",
    42,
    40,
    "close",
  );
  const supply = make(
    "supplies",
    "Chapitre IV · Expédition de ravitaillement",
    48,
    38,
    "regional",
  );
  const put = (
    m: TerrainDraft,
    x: number,
    y: number,
    terrain: Cell["terrain"],
    tile: number,
    blocked = false,
  ) => {
    if (x < 0 || y < 0 || x >= m.width || y >= m.height) return;
    const k = y * m.width + x;
    Object.assign(m.chapterFour!.cells[k], {
      terrain,
      tile,
      walk: !blocked,
      cost: terrain === "forest" ? 2 : 1,
      defense: terrain === "forest" ? 2 : 0,
      opaque: blocked,
    });
    m.tiles[k] = tile;
    m.blocked[k] = blocked;
  };
  const disk = (
    m: TerrainDraft,
    x: number,
    y: number,
    rx: number,
    ry: number,
    terrain: Cell["terrain"],
    tile: number,
    blocked = false,
  ) => {
    for (let yy = Math.max(0, y - ry); yy <= y + ry; yy++)
      for (let xx = Math.max(0, x - rx); xx <= x + rx; xx++)
        if (((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 < 1)
          put(m, xx, yy, terrain, tile, blocked);
  };
  const road = (m: TerrainDraft, points: number[][], width = 1) => {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1],
        [bx, by] = points[i];
      const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
      for (let j = 0; j <= steps; j++)
        for (let dx = 0; dx < width; dx++) {
          const x = Math.round(ax + ((bx - ax) * j) / Math.max(1, steps)) + dx,
            y = Math.round(ay + ((by - ay) * j) / Math.max(1, steps));
          put(
            m,
            x,
            y,
            ["water", "stairs"].includes(
              m.chapterFour!.cells[y * m.width + x]?.terrain,
            )
              ? "stairs"
              : "road",
            2,
          );
        }
    }
  };
  // Seed the approved exterior coordinates; the explored castle band is expanded below.
  const castle = buildPlan("castle"),
    sourceY = castle.height - 10;
  defense.chapterFour!.castleCrop = { sourceY, rows: 10 };
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < castle.width; x++) {
      const src = castle.cells[(sourceY + y) * castle.width + x];
      defense.chapterFour!.cells[y * 42 + x] = { ...src, y };
      defense.blocked[y * 42 + x] = !src.walk;
    }
  // Local-scale stream, open approaches, short connected wall fragments.
  for (let y = 10; y < 40; y++)
    for (let dx = 0; dx < 2; dx++)
      put(
        defense,
        32 + Math.round(Math.sin(y / 5) * 2) + dx,
        y,
        "water",
        4,
        true,
      );
  road(
    defense,
    [
      [20, 10],
      [20, 16],
      [17, 24],
      [20, 32],
      [21, 39],
    ],
    2,
  );
  road(
    defense,
    [
      [6, 39],
      [8, 30],
      [11, 22],
      [20, 16],
    ],
    2,
  );
  road(
    defense,
    [
      [20, 27],
      [30, 27],
      [37, 26],
      [41, 29],
    ],
    2,
  );
  const props: MilitaryProp[] = [];
  const seenTrees = new Set<string>();
  const hash = (x: number, y: number) => {
    let n = Math.imul(x + 71, 374761393) ^ Math.imul(y + 37, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  };
  // Staggered groves with gaps, not a modulo-aligned row or column.
  for (let y = 11; y < 39; y++)
    for (let x = 1; x < 41; x++) {
      const cell = defense.chapterFour!.cells[y * 42 + x];
      const n = hash(x, y);
      const grove =
        ((x - 6) / 7) ** 2 + ((y - 21) / 12) ** 2 < 1 ||
        ((x - 37) / 5) ** 2 + ((y - 30) / 10) ** 2 < 1;
      if (
        cell.terrain !== "grass" ||
        (x > 16 && x < 25) ||
        n % 100 >= (grove ? 32 : 7)
      )
        continue;
      const tree = n % 4 !== 0;
      if (
        tree &&
        (seenTrees.has(`${x},${y - 1}`) || seenTrees.has(`${x - 1},${y}`))
      )
        continue;
      props.push({
        id: `defense-${x}-${y}`,
        type: tree ? "tree" : "bush",
        x,
        y,
        w: 1,
        h: 1,
        sprite: tree ? n % 2 : 2,
        walk: !tree,
      });
      if (tree) {
        seenTrees.add(`${x},${y}`);
        put(defense, x, y, "tree", 5, true);
      } else put(defense, x, y, "forest", 6);
    }
  const walls: MilitaryCamp["walls"] = [];
  for (const [a, b, y] of [
    [9, 14, 15],
    [24, 28, 18],
    [4, 8, 31],
    [26, 29, 33],
  ])
    for (let x = a; x <= b; x++) {
      walls.push({ x, y, axis: "horizontal", material: "stone" });
      put(defense, x, y, "wall", 5, true);
    }
  defense.chapterFour!.outdoor = {
    width: 42,
    height: 40,
    cells: defense.chapterFour!.cells,
    groundCells: defense.chapterFour!.cells.map((c) => ({
      ...c,
      terrain:
        c.terrain === "tree" || c.terrain === "wall" ? "grass" : c.terrain,
    })),
    props,
    walls,
    buildings: [],
    start: { x: 21, y: 10 },
  };
  // Regional scale: connected masses rather than individual camp-size trees.
  for (const [x, y, rx, ry] of [
    [6, 7, 7, 6],
    [23, 5, 6, 5],
    [37, 12, 7, 6],
    [8, 24, 7, 5],
    [26, 25, 6, 7],
    [43, 31, 6, 6],
  ])
    disk(supply, x, y, rx, ry, "forest", 6);
  for (const [x, y, rx, ry] of [
    [3, 16, 5, 5],
    [18, 2, 5, 3],
    [31, 18, 5, 5],
    [42, 2, 6, 4],
    [18, 34, 5, 4],
  ])
    disk(supply, x, y, rx, ry, "rock", 7, true);
  for (let y = 0; y < 38; y++)
    for (let dx = 0; dx < 2; dx++)
      put(
        supply,
        23 + Math.round(Math.sin(y / 5) * 3) + dx,
        y,
        "water",
        4,
        true,
      );
  road(
    supply,
    [
      [4, 37],
      [4, 32],
      [13, 29],
      [15, 20],
      [21, 17],
      [31, 16],
      [37, 7],
      [43, 5],
    ],
    2,
  );
  road(
    supply,
    [
      [13, 29],
      [30, 29],
      [39, 23],
      [44, 17],
    ],
    2,
  );
  road(
    supply,
    [
      [15, 20],
      [12, 11],
      [8, 8],
    ],
    2,
  );
  road(
    supply,
    [
      [31, 16],
      [31, 8],
      [27, 6],
    ],
    2,
  );
  const villages: [number, number][] = [
    [6, 5],
    [10, 16],
    [13, 26],
    [28, 3],
    [36, 6],
    [39, 20],
    [30, 28],
  ];
  for (let i = 0; i < villages.length; i++) {
    const [x, y] = villages[i];
    supply.chapterFour!.villages.push({
      id: `village-${i + 1}`,
      x,
      y,
      w: 3,
      h: 3,
      entrance: [x + 1, y + 2],
    });
    for (let yy = y; yy < y + 3; yy++)
      for (let xx = x; xx < x + 3; xx++)
        put(supply, xx, yy, "village", 10, true);
    put(supply, x + 1, y + 2, "village", 10);
    road(
      supply,
      [
        [x + 1, y + 3],
        [x + 1, y + 4],
      ],
      2,
    );
  }
  const forestCells = new Set(
    supply
      .chapterFour!.cells.filter((c) => c.terrain === "forest")
      .map((c) => `${c.x},${c.y}`),
  );
  for (const c of supply.chapterFour!.cells)
    if (
      c.terrain === "forest" &&
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].every(([dx, dy]) => forestCells.has(`${c.x + dx},${c.y + dy}`)) &&
      hash(c.x, c.y) % 3 !== 0
    ) {
      Object.assign(c, {
        terrain: "tree",
        cost: 3,
        defense: 3,
        opaque: true,
        walk: true,
        tile: 6,
      });
      supply.tiles[c.y * supply.width + c.x] = 6;
    }
  // Forest is the same traversable terrain as the protected prologue: +2 defense, cost 2.
  for (const cell of supply.chapterFour!.cells)
    if (cell.terrain === "forest") {
      Object.assign(cell, {
        cost: 2,
        walk: true,
        defense: 2,
        opaque: false,
        tile: 5,
      });
      supply.tiles[cell.y * supply.width + cell.x] = 5;
      supply.blocked[cell.y * supply.width + cell.x] = false;
    }
  for (const m of [defense, supply])
    for (const [x, y] of [m.start, m.destination]) put(m, x, y, "road", 2);
  // Retain the approved outside composition, adding eight explored castle rows above it.
  const explored = chapterFourCastleState(),
    extra = 8,
    rows = 18,
    source = explored.map.height - rows;
  const oldCells = defense.chapterFour!.cells,
    oldTiles = defense.tiles;
  defense.height += extra;
  defense.chapterFour!.castleCrop = { sourceY: source, rows };
  defense.chapterFour!.cells = Array.from(
    { length: defense.width * defense.height },
    (_, k) => {
      const x = k % defense.width,
        y = Math.floor(k / defense.width);
      if (y >= rows) return { ...oldCells[(y - extra) * defense.width + x], y };
      const src = explored.map.cells[(source + y) * defense.width + x];
      return { ...src, y };
    },
  );
  defense.tiles = defense.chapterFour!.cells.map((_, k) =>
    k < rows * defense.width ? 0 : oldTiles[k - extra * defense.width],
  );
  defense.blocked = defense.chapterFour!.cells.map((c) => !c.walk);
  defense.start = [20, 4];
  defense.destination = [
    defense.destination[0],
    defense.destination[1] + extra,
  ];
  const outdoor = defense.chapterFour!.outdoor!;
  outdoor.height = defense.height;
  outdoor.cells = defense.chapterFour!.cells;
  outdoor.groundCells = outdoor.cells.map((c) => ({
    ...c,
    terrain: c.terrain === "tree" || c.terrain === "wall" ? "grass" : c.terrain,
  }));
  outdoor.props.forEach((p) => (p.y += extra));
  outdoor.walls.forEach((p) => (p.y += extra));
  outdoor.start.y += extra;
  // Bring the stream out through the eastern boundary, not to a dead end by the castle.
  const setDefense = (x: number, y: number, terrain: "grass" | "water") => {
    const k = y * defense.width + x,
      water = terrain === "water";
    Object.assign(defense.chapterFour!.cells[k], {
      terrain,
      walk: !water,
      cost: water ? 99 : 1,
      defense: 0,
      opaque: false,
      tile: water ? 4 : 0,
    });
    defense.tiles[k] = water ? 4 : 0;
    defense.blocked[k] = water;
  };
  for (const cell of defense.chapterFour!.cells)
    if (cell.terrain === "water" && cell.y <= 21)
      setDefense(cell.x, cell.y, "grass");
  for (let x = 33; x < defense.width; x++) setDefense(x, 22, "water");
  for (let x = 32; x < defense.width; x++) setDefense(x, 23, "water");
  const wallCells = new Set(outdoor.walls.map((w) => `${w.x},${w.y}`));
  outdoor.props = outdoor.props.filter(
    (p) =>
      !wallCells.has(`${p.x},${p.y}`) &&
      outdoor.cells[p.y * defense.width + p.x].terrain !== "water",
  );
  outdoor.groundCells = outdoor.cells.map((c) => ({
    ...c,
    terrain: c.terrain === "tree" || c.terrain === "wall" ? "grass" : c.terrain,
  }));
  return [defense, supply];
}

export function chapterFourCastleState() {
  const state = createPlanState(buildCastleExperimentPlan());
  state.map.doors.forEach((d) => state.opened.add(d.id));
  state.map.building.forEach((k) => state.revealed.add(k));
  return state;
}

/** Provisional staging only: the chapter-IV battle is not activated by these drafts. */
export const chapterFourScenarioDraft = {
  supplies: {
    arrival: [4, 34],
    villages: [
      { id: "village-1", role: "royal", reinforcementRounds: 3 },
      { id: "village-6", role: "royal", reinforcementRounds: 3 },
      { id: "village-5", role: "burned-by-bandits", burnRound: 3 },
      ...[2, 3, 4, 7].map((n) => ({ id: `village-${n}`, role: "resources" })),
    ],
    hostileApproaches: [
      [43, 31],
      [23, 7],
    ],
  },
  defense: {
    playerArea: "inside-castle",
    enemies: "outside-only",
    objective: "survive-until-dawn",
    rounds: null,
  },
} as const;
