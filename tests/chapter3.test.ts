import test from "node:test";
import assert from "node:assert/strict";
import { chapterThreeFixture } from "./fixtures/chapter3-campaign";
import {
  advanceChapterThree,
  breakCastleDoor,
  castlePlanState,
  checkCastleVictory,
  startChapterThree,
} from "../src/game/chapter3";
import { encode, decode } from "../src/game/save";
import {
  castlePlan,
  neighbors,
  objectCells,
  planWalkable,
} from "../src/data/plan-maps";
import { W, key } from "../src/game/active-map";
import { visibility } from "../src/game/vision";

test("chapitre III : double accord, château accessible, installation et reprise avant le IV", () => {
  let s = decode(encode(chapterThreeFixture()));
  const resistance = structuredClone(s.resistanceRoster);
  const killed = s.units.find((u) => u.owner === 1 && !u.leader)!;
  killed.hp = 0;
  const soldier = s.units.find((u) => u.owner === 2)!;
  const troops = [soldier, killed].map((u) => ({
    id: u.id,
    xp: u.xp,
    level: u.level,
    hp: u.hp,
    equipment: structuredClone(u.equipment),
  }));
  assert.ok(startChapterThree(s));
  assert.ok(advanceChapterThree(s, "journey", 2));
  assert.equal(advanceChapterThree(s, "journey", 2), false);
  s = decode(encode(s));
  assert.ok(advanceChapterThree(s, "journey", 1));
  assert.equal(s.chapter3!.worldStop, "3");
  assert.ok(advanceChapterThree(s, "arrival", 1));
  assert.ok(advanceChapterThree(s, "arrival", 2));
  assert.equal(W, 42);
  assert.equal(s.mapId, "castle");
  visibility(s);
  s = decode(encode(s));
  assert.deepEqual(s.resistanceRoster, resistance);
  for (const old of troops) {
    const { id, xp, level, hp, equipment } = s.units.find(
      (u) => u.id === old.id,
    )!;
    assert.deepEqual({ id, xp, level, hp, equipment }, old);
  }
  assert.ok(s.units.some((u) => u.owner === 0 && u.hp > 0));
  const hero = s.units.find((u) => u.owner === 1 && u.hp > 0)!;
  let reachable = new Set<number>();
  for (const door of castlePlan.doors) {
    const layout = castlePlanState(s.chapter3!.opened);
    const start = key(hero.x, hero.y);
    reachable = new Set([start]);
    for (const index of reachable)
      for (const next of neighbors(castlePlan, index))
        if (planWalkable(layout, next)) reachable.add(next);
    const adjacent = objectCells(castlePlan, door)
      .flatMap((k) => neighbors(castlePlan, k))
      .find((k) => reachable.has(k));
    assert.notEqual(adjacent, undefined, `Porte ${door.id} inaccessible`);
    hero.x = adjacent! % W;
    hero.y = Math.floor(adjacent! / W);
    assert.ok(breakCastleDoor(s, hero, door.x, door.y));
  }
  const layout = castlePlanState(s.chapter3!.opened);
  for (const index of reachable)
    for (const next of neighbors(castlePlan, index))
      if (planWalkable(layout, next)) reachable.add(next);
  for (const foe of s.units.filter((u) => u.owner === 0)) {
    assert.ok(
      reachable.has(key(foe.x, foe.y)),
      `Ennemi inaccessible ${foe.id}`,
    );
    foe.hp = 0;
  }
  checkCastleVictory(s);
  assert.equal(s.chapter3!.stage, "installation");
  assert.ok(advanceChapterThree(s, "installation", 2));
  s = decode(encode(s));
  assert.equal(s.chapter3!.nextChapter, undefined);
  assert.ok(advanceChapterThree(s, "installation", 1));
  s = decode(encode(s));
  assert.equal(s.chapter3!.castleName, "Château des Veilleurs");
  assert.equal(s.chapter3!.nextChapter, 4);
  assert.equal(s.phase, "summary");
  assert.equal(s.scene, null);
  assert.equal(startChapterThree(s), false);
});
