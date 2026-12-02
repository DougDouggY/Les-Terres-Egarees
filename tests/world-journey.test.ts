import { test } from "node:test";
import assert from "node:assert/strict";
import story from "../src/data/narrative-plan.json";
import {
  WorldJourney,
  CooperativeWorldJourney,
  worldStops,
  chapterRoute,
  worldDistance,
  journeyLight,
  landingApproach,
  journeyPlaceName,
} from "../src/data/world-journey";
import { mixedMusicVolume, mixedEffectVolume } from "../src/audio-mix";
const finish = (j: {
  moving: boolean;
  update: (seconds: number, speed?: number) => void;
}) => {
  let steps = 0;
  while (j.moving && steps++ < 50000) j.update(0.1, 8);
  assert.ok(steps < 50000);
};
test("voyage : tous les chapitres du plan, le facultatif et des coordonnées bornées", () => {
  assert.deepEqual(
    worldStops.map((s) => s.id),
    story.chapters.map((s) => s.id),
  );
  assert.equal(worldStops.find((s) => s.id === "10.5")?.optional, true);
  for (const s of worldStops)
    for (const p of [s, ...s.via])
      assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1);
  assert.equal(worldStops[3].x, worldStops[6].x);
  assert.equal(worldStops[3].y, worldStops[6].y);
});
test("voyage : trajets continus dans les deux sens, ports séparés par la mer et franchissement du pont", () => {
  assert.deepEqual(chapterRoute(0, 13), chapterRoute(13, 0).reverse());
  const ports = chapterRoute(8, 10);
  assert.ok(ports.some((p) => p.x > 0.5 && p.x < 0.65));
  const bridge = worldStops.findIndex((s) => s.id === "11");
  const path = chapterRoute(bridge - 1, bridge + 1),
    x = worldStops[bridge].x;
  assert.ok(path[0].x < x && path[path.length - 1].x > x);
});
test("voyage : bannière progressive, pause stable, aucun saut après suspension d’onglet", () => {
  const j = new WorldJourney(),
    initial = { ...j.position };
  assert.equal(j.travelTo(3), true);
  j.update(100, 1);
  assert.ok(worldDistance(initial, j.position) <= 9.001);
  assert.notDeepEqual(j.position, initial);
  j.paused = true;
  const stopped = JSON.stringify(j);
  j.update(0.1, 8);
  assert.equal(JSON.stringify(j), stopped);
  j.paused = false;
  finish(j);
  assert.equal(j.reached, 3);
  assert.equal(j.visited.size, 4);
});
test("voyage : toutes les étapes sont atteintes, découverte persistante au retour, remise à zéro", () => {
  const j = new WorldJourney();
  assert.equal(j.revealed(worldStops[13]), false);
  j.travelTo(13);
  finish(j);
  assert.equal(j.visited.size, 14);
  assert.deepEqual(j.position, { x: worldStops[13].x, y: worldStops[13].y });
  assert.equal(j.revealed(worldStops[13]), true);
  j.travelTo(0);
  finish(j);
  assert.equal(j.revealed(worldStops[13]), true);
  j.reset();
  assert.equal(j.trail.length, 1);
  assert.equal(j.revealed(worldStops[13]), false);
  assert.equal(j.reached, 0);
  assert.equal(j.travelTo(-1), false);
  assert.equal(j.travelTo(90), false);
  assert.equal(j.travelTo(0), false);
});
test("audio : accueil et pas inchangés, musiques de jeu et impacts atténués même avec des préférences existantes", () => {
  assert.equal(mixedMusicVolume(0.28, "title"), 0.28);
  assert.ok(mixedMusicVolume(0.8, "battle") < 0.4);
  assert.ok(mixedMusicVolume(0.8, "story") < mixedMusicVolume(0.8, "battle"));
  assert.equal(mixedEffectVolume(0.65, "step", 0.48), 0.65 * 0.48);
  assert.equal(mixedEffectVolume(0.65, "step-armor", 0.48), 0.65 * 0.48);
  assert.ok(mixedEffectVolume(0.65, "sword", 0.8) < 0.65 * 0.8);
});

test("deux groupes : séparation aux chapitres 4 et 6, attente et réunion aux étapes communes", () => {
  const j = new CooperativeWorldJourney();
  j.travelTo(4);
  finish(j);
  assert.equal(j.separated, true);
  assert.equal(j.groups[1].position.x, worldStops[3].x);
  j.travelTo(5);
  finish(j);
  assert.equal(j.separated, false);
  j.travelTo(6);
  finish(j);
  assert.equal(j.separated, true);
  j.travelTo(7);
  finish(j);
  assert.equal(j.separated, false);
  j.travelTo(13);
  finish(j);
  assert.ok(j.groups.every((g) => g.visited.size === 14));
  j.travelTo(0);
  finish(j);
  assert.equal(j.reached, 0);
  assert.equal(j.separated, false);
  j.reset();
  assert.equal(j.trail.length, landingApproach.length);
});

test("itinéraire : passage à la grotte, retours au château après ravitaillement et convoi", () => {
  const j = new CooperativeWorldJourney();
  const phases = new Map<string, { x: number; y: number }[]>();
  j.travelTo(6);
  for (let n = 0; j.moving && n < 10000; n++) {
    j.update(0.1, 8);
    if (!j.groups.some((g) => g.moving))
      phases.set(
        j.phaseLabel,
        j.groups.map((g) => ({ ...g.position })),
      );
  }
  assert.ok([...phases.keys()].some((s) => s.includes("refuge de Maëlys")));
  const castle = worldStops[3];
  for (const name of ["Ravitaillement terminé", "Convoi terminé"]) {
    const entry = [...phases.entries()].find(([s]) => s.startsWith(name));
    assert.ok(entry, name);
    assert.ok(entry[1].every((p) => worldDistance(p, castle) < 0.001));
  }
  assert.equal(j.canResolveSix, true);
});

test("chapitre 6 : chaque ordre de victoire rejoint l’autre équipe puis revient au château sans rejouer la séquence", () => {
  for (const first of ["castle", "ambush"] as const) {
    const j = new CooperativeWorldJourney();
    j.travelTo(6);
    finish(j);
    const wolf = { ...j.groups[0].position },
      bear = { ...j.groups[1].position };
    assert.equal(j.resolveChapterSix(first), true);
    j.update(0.1, 1);
    if (first === "castle") {
      assert.deepEqual(j.groups[0].position, wolf);
      assert.notDeepEqual(j.groups[1].position, bear);
    } else {
      assert.notDeepEqual(j.groups[0].position, wolf);
      assert.deepEqual(j.groups[1].position, bear);
    }
    finish(j);
    assert.equal(j.canResolveSix, false);
    assert.equal(j.resolveChapterSix(first), false);
    assert.equal(j.canFinishSix, true);
    const support = first === "castle" ? wolf : bear;
    assert.ok(
      j.groups.every((g) => worldDistance(g.position, support) < 0.001),
    );
    assert.equal(j.finishChapterSix(), true);
    finish(j);
    assert.equal(j.canFinishSix, false);
    assert.ok(
      j.groups.every((g) => worldDistance(g.position, worldStops[3]) < 0.001),
    );
    j.travelTo(7);
    assert.match(j.phaseLabel, /Départ commun du château/);
    finish(j);
    assert.equal(j.separated, false);
  }
});

test("halte facultative : sur la route entre port et pont, la nuit, les deux choix reprennent au même endroit", () => {
  const port = worldStops[10],
    event = worldStops[11],
    bridge = worldStops[12];
  assert.ok(port.x < event.x && event.x < bridge.x);
  for (const choice of ["combat", "continue"] as const) {
    const j = new CooperativeWorldJourney();
    j.encounterChoice = choice;
    j.travelTo(11);
    finish(j);
    assert.ok(j.hour % 24 < 5 || j.hour % 24 > 20);
    assert.match(
      j.phaseLabel,
      choice === "combat" ? /arrêt pour le combat/ : /sans combat/,
    );
    j.travelTo(12);
    finish(j);
    assert.ok(j.groups.every((g) => worldDistance(g.position, bridge) < 0.001));
  }
});

test("lumière : aube et crépuscule progressifs, pause du voyage sans avancer l’heure", () => {
  assert.ok(journeyLight(0).night > journeyLight(12).night);
  assert.ok(journeyLight(6).warm > journeyLight(12).warm);
  assert.ok(journeyLight(19).warm > 0);
  assert.ok(
    Math.abs(journeyLight(18.99).night - journeyLight(19.01).night) < 0.01,
  );
  const j = new CooperativeWorldJourney();
  j.travelTo(4);
  j.update(0.1, 1);
  j.paused = true;
  const hour = j.hour;
  j.update(100, 8);
  assert.equal(j.hour, hour);
});

test("côte et horaires : plage visible sans déplacer les pions, prologue nocturne, château de jour et séparation au crépuscule", () => {
  const j = new CooperativeWorldJourney();
  assert.equal(journeyLight(j.hour).label, "Nuit");
  assert.ok(j.revealed({ x: 0.1, y: 0.93 }));
  assert.deepEqual(j.position, { x: worldStops[0].x, y: worldStops[0].y });
  j.travelTo(3);
  finish(j);
  assert.equal(journeyLight(j.hour).label, "Jour");
  j.travelTo(4);
  finish(j);
  assert.equal(journeyLight(j.hour).label, "Jour");
  j.travelTo(6);
  finish(j);
  assert.equal(journeyLight(j.hour).label, "Coucher du jour");
  j.reset();
  assert.equal(journeyLight(j.hour).label, "Nuit");
  assert.ok(j.revealed({ x: 0.1, y: 0.93 }));
});
test("occupation : noms historiques, abandon du château et maintien de la garnison dans la forteresse", () => {
  const j = new CooperativeWorldJourney();
  const name = (id: string) => journeyPlaceName(id, j);
  assert.equal(name("3"), "Château abandonné");
  assert.equal(name("7"), "Fort de Rochegarde");
  j.travelTo(3);
  finish(j);
  assert.equal(name("3"), "Château abandonné");
  j.travelTo(4);
  finish(j);
  assert.equal(name("3"), "Château de l’Alliance");
  j.travelTo(6);
  finish(j);
  assert.equal(name("3"), "Château de l’Alliance");
  j.travelTo(7);
  finish(j);
  assert.equal(name("3"), "Château abandonné");
  assert.equal(j.fortressOccupied, false);
  j.travelTo(8);
  finish(j);
  assert.equal(name("7"), "Forteresse de l’Alliance");
  j.travelTo(13);
  finish(j);
  assert.equal(j.fortressOccupied, true);
  j.reset();
  assert.equal(j.fortressOccupied, false);
  assert.equal(name("7"), "Fort de Rochegarde");
});
