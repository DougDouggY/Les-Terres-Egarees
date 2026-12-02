import { allianceCastleName } from "../game/alliance-name";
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
export const homeCastle = point(0.14, 0.55);
export const maelysCave = point(0.2, 0.39);
export const ambushClearing = point(0.21, 0.64);
const locations: {
  id: string;
  x: number;
  y: number;
  via?: [number, number][];
  labelOffset?: [number, number];
}[] = [
  { id: "prologue", x: 0.18, y: 0.79 },
  {
    id: "1",
    x: 0.2,
    y: 0.51,
    via: [
      [0.17, 0.73],
      [0.16, 0.65],
      [0.18, 0.58],
    ],
  },
  {
    id: "2",
    x: 0.31,
    y: 0.36,
    via: [
      [0.2, 0.39],
      [0.25, 0.39],
    ],
  },
  {
    id: "3",
    ...homeCastle,
    via: [
      [0.26, 0.42],
      [0.22, 0.47],
      [0.18, 0.5],
    ],
  },
  {
    id: "4",
    x: 0.29,
    y: 0.62,
    via: [
      [0.18, 0.6],
      [0.23, 0.63],
    ],
    labelOffset: [0, -15],
  },
  {
    id: "5",
    x: 0.32,
    y: 0.75,
    via: [
      [0.18, 0.6],
      [0.2, 0.7],
      [0.26, 0.75],
    ],
  },
  {
    id: "6",
    ...homeCastle,
    via: [
      [0.26, 0.75],
      [0.2, 0.7],
      [0.18, 0.6],
    ],
    labelOffset: [20, 15],
  },
  {
    id: "7",
    x: 0.35,
    y: 0.83,
    via: [
      [0.18, 0.6],
      [0.2, 0.7],
      [0.26, 0.75],
      [0.32, 0.78],
    ],
  },
  {
    id: "8",
    x: 0.44,
    y: 0.6,
    via: [
      [0.39, 0.76],
      [0.41, 0.69],
    ],
  },
  { id: "9", x: 0.55, y: 0.59, via: [[0.5, 0.59]] },
  { id: "10", x: 0.64, y: 0.6, via: [[0.6, 0.59]] },
  {
    id: "10.5",
    x: 0.74,
    y: 0.59,
    via: [
      [0.68, 0.58],
      [0.71, 0.58],
    ],
  },
  {
    id: "11",
    x: 0.82,
    y: 0.66,
    via: [
      [0.78, 0.6],
      [0.8, 0.64],
    ],
  },
  {
    id: "12",
    x: 0.92,
    y: 0.81,
    via: [
      [0.87, 0.67],
      [0.9, 0.73],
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
  followPath(path: readonly WorldPoint[], chapter = this.reached) {
    this.destination = this.leg = chapter;
    this.steps = path.map((p) => point(p.x, p.y));
    if (!this.steps.length) this.steps.push({ ...this.position });
    this.paused = false;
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

/** The first cleared area includes the landing beach, not only the inland camp. */
export const landingApproach: readonly WorldPoint[] = [
  point(0.1, 0.93),
  point(0.11, 0.89),
  point(0.14, 0.84),
  point(0.18, 0.79),
];
/** Provisional assignment for the preview: wolf travels, bear defends. */
export const worldGroupStops: readonly WorldStop[][] = [
  worldStops.map((s) =>
    s.id === "6" ? { ...s, ...ambushClearing } : { ...s },
  ),
  worldStops.map((s) =>
    s.id === "4" ? { ...s, ...homeCastle, via: [] } : { ...s },
  ),
];
export type FirstCombat = "castle" | "ambush";
type JourneyPhase = {
  chapter: number;
  label: string;
  paths: WorldPoint[][];
  hours: number;
};
const routeLength = (start: WorldPoint, path: WorldPoint[]) =>
  path.reduce((v, p, i) => v + worldDistance(i ? path[i - 1] : start, p), 0);
/** Preview choreography only. Never mutates campaign choices or starts real battles. */
export class CooperativeWorldJourney {
  readonly groups = worldGroupStops.map((stops) => new WorldJourney(stops));
  trail: WorldPoint[] = landingApproach.map((p) => ({ ...p }));
  private cursors = [1, 1];
  private target = 0;
  private current = 0;
  private queue: JourneyPhase[] = [];
  private phase?: JourneyPhase;
  private length = 1;
  private travelled = 0;
  private startHour = 22;
  private hold = 0;
  private resolvedSix = false;
  private sixFirstFinished = false;
  firstCombat: FirstCombat = "castle";
  encounterChoice: "combat" | "continue" = "combat";
  hour = 22;
  phaseLabel = "Lisière des bois";
  constructor(readonly allianceName = "L’Alliance") {}
  homeOccupied = false;
  fortressOccupied = false;
  get position() {
    return this.groups[0].position;
  }
  get reached() {
    return this.current;
  }
  get destination() {
    return this.target;
  }
  get moving() {
    return !!this.phase || this.queue.length > 0;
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
  get canResolveSix() {
    return (
      !this.moving &&
      this.current === 6 &&
      !this.resolvedSix &&
      !this.sixFirstFinished
    );
  }
  get canFinishSix() {
    return (
      !this.moving &&
      this.current === 6 &&
      this.sixFirstFinished &&
      !this.resolvedSix
    );
  }
  reset() {
    this.groups.forEach((g) => g.reset());
    this.trail = landingApproach.map((p) => ({ ...p }));
    this.cursors = [1, 1];
    this.target = this.current = 0;
    this.queue = [];
    this.phase = undefined;
    this.resolvedSix = false;
    this.sixFirstFinished = false;
    this.hour = 22;
    this.phaseLabel = "Lisière des bois";
    this.hold = 0;
    this.homeOccupied = false;
    this.fortressOccupied = false;
  }
  private add(
    chapter: number,
    label: string,
    a: WorldPoint[],
    b = a,
    hours = 2,
  ) {
    this.queue.push({ chapter, label, paths: [a, b], hours });
  }
  private firstOutcomeSix() {
    if (this.firstCombat === "castle")
      this.add(
        6,
        "Défense terminée · renforts vers l’embuscade",
        [ambushClearing],
        [point(0.18, 0.6), ambushClearing],
        0.8,
      );
    else
      this.add(
        6,
        "Embuscade terminée · retour pour défendre le château",
        [point(0.18, 0.6), homeCastle],
        [],
        0.8,
      );
  }
  private finishOutcomeSix() {
    if (this.firstCombat === "castle")
      this.add(
        6,
        "Combats terminés · retour des deux groupes au château",
        [point(0.18, 0.6), homeCastle],
        undefined,
        1,
      );
    else
      this.add(
        6,
        "Défense terminée · les deux groupes sont au château",
        [],
        [],
        0.2,
      );
  }
  private aftermathSix() {
    if (!this.sixFirstFinished) this.firstOutcomeSix();
    this.finishOutcomeSix();
  }
  resolveChapterSix(first: FirstCombat) {
    if (!this.canResolveSix) return false;
    this.firstCombat = first;
    this.sixFirstFinished = true;
    this.firstOutcomeSix();
    this.beginNext();
    return true;
  }
  finishChapterSix() {
    if (!this.canFinishSix) return false;
    this.finishOutcomeSix();
    this.beginNext();
    return true;
  }
  private planForward(from: number, to: number) {
    for (let i = from + 1; i <= to; i++) {
      if (i === 2) {
        this.add(
          1,
          "Après la rencontre · refuge de Maëlys",
          [point(0.2, 0.46), maelysCave],
          undefined,
          1,
        );
        this.add(
          2,
          "Départ de la grotte · camp du Royaume",
          [point(0.25, 0.39), worldStops[2]],
          undefined,
          2,
        );
      } else if (i === 4) {
        this.add(
          3,
          "Deux jours de réparations et d’installation au château",
          [],
          [],
          48,
        );
        this.add(
          4,
          "Ravitaillement · un groupe part, l’autre défend le château",
          [point(0.18, 0.6), point(0.23, 0.63), worldStops[4]],
          [],
          3,
        );
      } else if (i === 5) {
        this.add(
          4,
          "Après 35 rounds de ravitaillement · nuit et repli impératif",
          [],
          [],
          6,
        );
        this.add(
          4,
          "Ravitaillement terminé · retour au château",
          [point(0.23, 0.63), point(0.18, 0.6), homeCastle],
          [],
          7,
        );
        this.add(
          5,
          "Départ commun · grande route du convoi",
          [point(0.18, 0.6), point(0.2, 0.7), point(0.26, 0.75), worldStops[5]],
          undefined,
          4,
        );
      } else if (i === 6) {
        this.add(
          5,
          "Convoi terminé · retour au château",
          [point(0.26, 0.75), point(0.2, 0.7), point(0.18, 0.6), homeCastle],
          undefined,
          4,
        );
        this.add(
          6,
          "Nouvelle séparation · embuscade et défense du château",
          [point(0.18, 0.6), ambushClearing],
          [],
          7,
        );
      } else if (i === 7) {
        // If starting at 6, its aftermath may already have been played manually.
        if (from < 6 || !this.resolvedSix) this.aftermathSix();
        this.add(
          7,
          "Départ commun du château · forteresse ennemie",
          [...worldStops[7].via, worldStops[7]],
          undefined,
          6,
        );
      } else {
        const labels: Record<string, string> = {
          "1": "Rencontre sur le chemin de la grotte",
          "3": "Installation au château",
          "8": "Vers le port",
          "9": "Traversée en mer",
          "10": "Arrivée au port abandonné",
          "10.5": "Halte nocturne sur la route du pont · événement facultatif",
          "11": "Reprise du trajet · le pont",
          "12": "Vers la citadelle royale",
        };
        this.add(
          i,
          (i === 11
            ? this.encounterChoice === "combat"
              ? "Halte nocturne sur la route du pont · arrêt pour le combat"
              : "Halte nocturne · choix de poursuivre sans combat"
            : labels[worldStops[i].id]) ?? "Voyage",
          [...worldStops[i].via, worldStops[i]],
          undefined,
          i === 1
            ? 9
            : i === 12
              ? 7
              : i === 10
                ? 5
                : i === 9
                  ? 15
                  : i === 7
                    ? 6
                    : 2,
        );
      }
    }
  }
  travelTo(index: number) {
    if (
      this.moving ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= worldStops.length ||
      index === this.current
    )
      return false;
    this.target = index;
    if (index > this.current) this.planForward(this.current, index);
    else {
      // Backtracking is a review tool, not a second execution of story outcomes.
      for (let i = this.current - 1; i >= index; i--)
        this.add(
          i,
          "Retour dans l’aperçu",
          chapterRoute(i + 1, i, worldGroupStops[0]).slice(1),
          chapterRoute(i + 1, i, worldGroupStops[1]).slice(1),
          1,
        );
      this.resolvedSix = false;
      this.sixFirstFinished = false;
    }
    this.paused = false;
    this.beginNext();
    return true;
  }
  private beginNext() {
    this.phase = this.queue.shift();
    if (!this.phase) return;
    this.phaseLabel = this.phase.label;
    if (
      this.phase.chapter === 4 &&
      this.phase.label.startsWith("Ravitaillement ·")
    )
      this.homeOccupied = true;
    if (
      this.phase.chapter === 7 &&
      this.phase.label.startsWith("Départ commun")
    )
      this.homeOccupied = false;
    if (this.phase.chapter === 8 && this.phase.label.startsWith("Vers le port"))
      this.fortressOccupied = true;
    this.startHour = this.hour;
    this.travelled = 0;
    this.hold = 0;
    this.length = Math.max(
      1,
      ...this.groups.map((g, i) =>
        routeLength(g.position, this.phase!.paths[i]),
      ),
    );
    this.groups.forEach((g, i) =>
      g.followPath(this.phase!.paths[i], this.phase!.chapter),
    );
  }
  update(seconds: number, speed = 1) {
    if (!this.phase || this.paused || !Number.isFinite(seconds) || seconds <= 0)
      return;
    const dt = Math.min(seconds, 0.1);
    let distance = 0;
    this.groups.forEach((g, i) => {
      const old = { ...g.position };
      g.update(dt, speed);
      distance = Math.max(distance, worldDistance(old, g.position));
      this.trail.push(...g.trail.slice(this.cursors[i]));
      this.cursors[i] = g.trail.length;
    });
    this.travelled += distance;
    this.hour =
      this.startHour +
      this.phase.hours * Math.min(1, this.travelled / this.length);
    if (!this.groups.some((g) => g.moving)) {
      this.hour = this.startHour + this.phase.hours;
      this.hold += dt * Math.max(0.25, Math.min(8, speed));
      if (this.hold < 0.85) return;
      this.current = this.phase.chapter;
      if (
        this.phase.label.startsWith("Défense terminée · les deux") ||
        this.phase.label.startsWith("Combats terminés")
      )
        this.resolvedSix = true;
      this.phase = undefined;
      this.beginNext();
    }
  }
  revealed(p: WorldPoint) {
    return this.trail.some((t) => worldDistance(t, p) < 58);
  }
}

export const worldPlaceNames: Record<string, string> = {
  prologue: "Lisière des bois",
  "1": "Chemin forestier",
  "2": "Camp du Royaume",
  "3": "Château abandonné",
  "4": "Villages",
  "5": "Grande route",
  "6": "Château abandonné",
  "7": "Fort de Rochegarde",
  "8": "Port de Brumeval",
  "9": "Détroit",
  "10": "Port abandonné",
  "10.5": "Route du pont",
  "11": "Pont de pierre",
  "12": "Citadelle royale",
};
/** Occupation follows chapter events, rather than fog visibility or the selected target. */
export function journeyPlaceName(
  id: string,
  state: {
    homeOccupied: boolean;
    fortressOccupied: boolean;
    allianceName?: string;
  },
) {
  if ((id === "3" || id === "6") && state.homeOccupied)
    return allianceCastleName(state.allianceName ?? "L’Alliance");
  if (id === "7" && state.fortressOccupied) return "Forteresse de l’Alliance";
  return worldPlaceNames[id];
}
/** Continuous lighting, shared by both markers; values can also be previewed manually. */
export function journeyLight(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const daylight = Math.max(0, Math.min(1, (h - 5) / 2, (20 - h) / 2));
  const dawn = Math.max(0, 1 - Math.abs(h - 6) / 1.8);
  const dusk = Math.max(0, 1 - Math.abs(h - 19) / 1.8);
  return {
    night: (1 - daylight) * 0.53,
    warm: Math.max(dawn, dusk) * 0.25,
    label:
      h < 5 || h >= 21
        ? "Nuit"
        : h < 8
          ? "Lever du jour"
          : h < 17
            ? "Jour"
            : h < 21
              ? "Coucher du jour"
              : "Nuit",
  };
}
