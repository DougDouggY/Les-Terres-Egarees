import { test } from "node:test";
import assert from "node:assert/strict";
import story from "../src/data/narrative-plan.json";
import {
  WorldJourney,
  CooperativeWorldJourney,
  worldStops,
  chapterRoute,
  worldDistance,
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
  assert.equal(j.trail.length, 1);
});
