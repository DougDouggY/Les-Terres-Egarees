import story from "./narrative-plan.json";
export type WorldPoint = { x: number; y: number };
export type WorldStop = WorldPoint & {
  id: string;
  label: string;
  optional: boolean;
  via: WorldPoint[];
  labelOffset?: [number, number];
};
const point = (x: number, y: number): WorldPoint => ({ x, y });
/** Cartographic layout for the independent review. This does not author missions. */
const locations: {
  id: string;
  x: number;
  y: number;
  via?: [number, number][];
  labelOffset?: [number, number];
}[] = [
  { id: "prologue", x: 0.19, y: 0.79 },
  {
    id: "1",
    x: 0.22,
    y: 0.69,
    via: [
      [0.22, 0.77],
      [0.26, 0.74],
      [0.26, 0.72],
    ],
  },
  {
    id: "2",
    x: 0.265,
    y: 0.55,
    via: [
      [0.2, 0.64],
      [0.23, 0.59],
    ],
  },
  {
    id: "3",
    x: 0.17,
    y: 0.46,
    via: [
      [0.24, 0.52],
      [0.2, 0.5],
    ],
    labelOffset: [-22, -18],
  },
  {
    id: "4",
    x: 0.315,
    y: 0.45,
    via: [
      [0.21, 0.46],
      [0.26, 0.47],
    ],
  },
  {
    id: "5",
    x: 0.355,
    y: 0.36,
    via: [
      [0.3, 0.42],
      [0.33, 0.39],
    ],
  },
  {
    id: "6",
    x: 0.17,
    y: 0.46,
    via: [
      [0.31, 0.35],
      [0.26, 0.39],
      [0.22, 0.43],
    ],
    labelOffset: [20, 15],
  },
  {
    id: "7",
    x: 0.33,
    y: 0.245,
    via: [
      [0.2, 0.41],
      [0.25, 0.35],
      [0.285, 0.31],
    ],
  },
  {
    id: "8",
    x: 0.458,
    y: 0.425,
    via: [
      [0.36, 0.27],
      [0.39, 0.31],
      [0.41, 0.35],
      [0.43, 0.39],
    ],
  },
  {
    id: "9",
    x: 0.58,
    y: 0.405,
    via: [
      [0.49, 0.42],
      [0.535, 0.425],
    ],
  },
  {
    id: "10",
    x: 0.675,
    y: 0.415,
    via: [
      [0.62, 0.415],
      [0.66, 0.43],
    ],
  },
  {
    id: "10.5",
    x: 0.775,
    y: 0.56,
    via: [
      [0.7, 0.47],
      [0.74, 0.51],
    ],
  },
  {
    id: "11",
    x: 0.835,
    y: 0.395,
    via: [
      [0.79, 0.52],
      [0.8, 0.46],
      [0.805, 0.405],
    ],
  },
  {
    id: "12",
    x: 0.92,
    y: 0.185,
    via: [
      [0.87, 0.39],
      [0.88, 0.36],
      [0.91, 0.31],
      [0.94, 0.26],
      [0.925, 0.22],
    ],
  },
];
export const worldStops: WorldStop[] = locations.map((s) => ({
  ...s,
  label: s.id === "prologue" ? "Prologue" : s.id,
  optional: !!story.chapters.find((c) => c.id === s.id)?.optional,
  via: (s.via ?? []).map(([x, y]) => point(x, y)),
}));
export const worldDistance = (a: WorldPoint, b: WorldPoint) =>
  Math.hypot((a.x - b.x) * 1000, (a.y - b.y) * 640);
export function chapterRoute(
  from: number,
  to: number,
  stops: readonly WorldStop[] = worldStops,
): WorldPoint[] {
  const points: WorldPoint[] = [point(stops[from].x, stops[from].y)];
  const direction = to >= from ? 1 : -1;
  for (let i = from; i !== to; i += direction) {
    const next = i + direction;
    const edge = [
      stops[Math.min(i, next)],
      ...stops[Math.max(i, next)].via,
      stops[Math.max(i, next)],
    ];
    points.push(
      ...(direction === 1 ? edge.slice(1) : edge.reverse().slice(1)).map((p) =>
        point(p.x, p.y),
      ),
    );
  }
  return points;
}
/** Local review state only: never reads/writes campaigns, storage or combat RNG. */
export class WorldJourney {
  position: WorldPoint;
  readonly stops: readonly WorldStop[];
  reached = 0;
  destination = 0;
  paused = false;
  trail: WorldPoint[];
  visited = new Set([0]);
  private steps: WorldPoint[] = [];
  private leg = 1;
  private direction = 1;
  constructor(stops: readonly WorldStop[] = worldStops) {
    this.stops = stops;
    this.position = point(stops[0].x, stops[0].y);
    this.trail = [{ ...this.position }];
  }
  get moving() {
    return this.steps.length > 0;
  }
  reset() {
    this.position = point(this.stops[0].x, this.stops[0].y);
    this.reached = 0;
    this.destination = 0;
    this.paused = false;
    this.trail = [{ ...this.position }];
    this.visited = new Set([0]);
    this.steps = [];
  }
  travelTo(index: number) {
    if (
      this.moving ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= this.stops.length ||
      index === this.reached
    )
      return false;
    this.destination = index;
    this.direction = index > this.reached ? 1 : -1;
    this.leg = this.reached + this.direction;
    this.steps = chapterRoute(this.reached, this.leg, this.stops).slice(1);
    this.paused = false;
    return true;
  }
  private revealSegment(a: WorldPoint, b: WorldPoint) {
    const steps = Math.max(1, Math.ceil(worldDistance(a, b) / 5));
    for (let i = 1; i <= steps; i++) {
      const p = {
        x: a.x + ((b.x - a.x) * i) / steps,
        y: a.y + ((b.y - a.y) * i) / steps,
      };
      if (worldDistance(this.trail[this.trail.length - 1], p) >= 4)
        this.trail.push(p);
    }
  }
  update(seconds: number, speed = 1) {
    if (
      !this.moving ||
      this.paused ||
      !Number.isFinite(seconds) ||
      seconds <= 0
    )
      return;
    let distance =
      Math.min(seconds, 0.1) * 90 * Math.max(0.25, Math.min(8, speed));
    while (distance > 0 && this.steps.length) {
      const goal = this.steps[0],
        length = worldDistance(this.position, goal),
        old = { ...this.position };
      const fraction = length ? Math.min(1, distance / length) : 1;
      this.position = {
        x: old.x + (goal.x - old.x) * fraction,
        y: old.y + (goal.y - old.y) * fraction,
      };
      this.revealSegment(old, this.position);
      distance -= Math.min(distance, length);
      if (fraction < 1) break;
      this.steps.shift();
      if (!this.steps.length) {
        this.reached = this.leg;
        this.visited.add(this.reached);
        this.trail.push({ ...this.position });
        if (this.reached !== this.destination) {
          this.leg += this.direction;
          this.steps = chapterRoute(this.reached, this.leg, this.stops).slice(
            1,
          );
        }
      }
    }
  }
  revealed(p: WorldPoint) {
    return this.trail.some((t) => worldDistance(t, p) < 58);
  }
}

/** Review layout for the two missions whose teams separate in the existing plan. */
export const worldGroupStops: readonly WorldStop[][] = [
  worldStops.map((s) =>
    s.id === "6"
      ? { ...s, x: 0.26, y: 0.39, via: [point(0.31, 0.35)] }
      : s.id === "7"
        ? { ...s, via: [point(0.22, 0.43), point(0.17, 0.46), ...s.via] }
        : { ...s },
  ),
  worldStops.map((s) =>
    s.id === "4"
      ? { ...s, x: worldStops[3].x, y: worldStops[3].y, via: [] }
      : { ...s },
  ),
];
/** Both parties reach the chapter before its transition completes; fog is shared. */
export class CooperativeWorldJourney {
  readonly groups = worldGroupStops.map((stops) => new WorldJourney(stops));
  trail: WorldPoint[] = [{ ...this.groups[0].position }];
  private cursors = [1, 1];
  private direction = 1;
  private target = 0;
  get position() {
    return this.groups[0].position;
  }
  get reached() {
    const reached = this.groups.map((g) => g.reached);
    return this.direction > 0 ? Math.min(...reached) : Math.max(...reached);
  }
  get destination() {
    return this.target;
  }
  get moving() {
    return this.groups.some((g) => g.moving) || this.reached !== this.target;
  }
  get paused() {
    return this.groups[0].paused;
  }
  set paused(value: boolean) {
    this.groups.forEach((g) => (g.paused = value));
  }
  get separated() {
    return worldDistance(this.groups[0].position, this.groups[1].position) > 12;
  }
  reset() {
    this.groups.forEach((g) => g.reset());
    this.trail = [{ ...this.groups[0].position }];
    this.cursors = [1, 1];
    this.direction = 1;
    this.target = 0;
  }
  travelTo(index: number) {
    if (
      this.moving ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= worldStops.length ||
      index === this.reached
    )
      return false;
    this.direction = index >= this.reached ? 1 : -1;
    this.target = index;
    this.groups.forEach((g) => g.travelTo(this.reached + this.direction));
    return true;
  }
  update(seconds: number, speed = 1) {
    if (this.paused) return;
    this.groups.forEach((g, i) => {
      g.update(seconds, speed);
      this.trail.push(...g.trail.slice(this.cursors[i]));
      this.cursors[i] = g.trail.length;
    });
    if (!this.groups.some((g) => g.moving) && this.reached !== this.target) {
      const next = this.reached + this.direction;
      this.groups.forEach((g) => g.travelTo(next));
    }
  }
  revealed(p: WorldPoint) {
    return this.trail.some((t) => worldDistance(t, p) < 58);
  }
}
