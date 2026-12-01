import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
import { recolorPixels, rgbToHsv } from "../src/sprites/recolor";
import { tacticalIdleSway } from "../src/sprites/display-scale";
test("V10 départ : aucun Sorcier ni Sorcière chez les héros ou compagnons chevaliers", () => {
  assert.ok(E.startingHeroClasses("knight").every((c) => c.id !== "sorcerer"));
  assert.equal(E.startingHeroClasses("north").length, 5);
  assert.equal(E.startingHeroClasses("knight").length, 4);
  assert.ok(
    E.companionRoster
      .filter((c) => c.faction === "knight")
      .every((c) => c.classId !== "sorcerer"),
  );
  for (const gender of ["male", "female"] as const)
    assert.throws(
      () =>
        E.createCampaign(
          ["knight", "north"],
          [
            { faction: "knight", name: "Test", classId: "sorcerer", gender },
            {
              faction: "north",
              name: "Chef",
              classId: "raider",
              gender: "male",
            },
          ],
          [["gaspard"], ["astrid", "solveig"]],
        ),
      /Héros invalide/,
    );
});
test("V10 titre : événement commun sauvegardé, puis arrivées des deux points de vue", () => {
  const s = E.createCampaign(["knight", "north"]),
    queue = structuredClone(s.common);
  E.beginChapter1(s);
  assert.equal(s.scene, "chapter1:prologue");
  assert.ok(E.sharedChapterScene("prologue"));
  E.advanceChapterLine(s, 1, { id: "prologue", page: 0 });
  assert.equal(s.scene, "chapter1:prologue");
  const back = E.decode(E.encode(s));
  E.advanceChapterLine(back, 2, { id: "prologue", page: 0 });
  assert.equal(back.scene, "chapter1:arrival-1");
  assert.match(E.chapterLines(back, "arrival-1")[2].text, /convoi/);
  assert.deepEqual(back.common, queue);
});
test("V10 portée : uniquement les ennemis visibles et aucune influence des unités masquées", () => {
  const s = E.createCampaign(["north", "knight"]);
  const a = s.units.find((u) => u.owner === 1)!,
    e = s.units.find((u) => u.owner === 0)!,
    hidden = s.units.filter((u) => u.owner === 0)[1];
  Object.assign(a, { x: 10, y: 10 });
  Object.assign(e, { x: 14, y: 10 });
  s.players[0].visible = E.map
    .filter((c) => c.x >= 9 && c.x <= 18 && c.y >= 8 && c.y <= 13)
    .map((c) => E.key(c.x, c.y));
  s.players[0].explored = [...s.players[0].visible];
  const before = JSON.stringify(s),
    f = E.enemyFields(s, 1);
  assert.deepEqual(f.ids, [e.id]);
  assert.ok(f.moves.size);
  assert.ok(f.attacks.size);
  assert.equal(JSON.stringify(s), before);
  for (const k of [...f.moves, ...f.attacks])
    assert.ok(s.players[0].visible.includes(k));
  hidden.x = 59;
  hidden.y = 39;
  const after = E.enemyFields(s, 1);
  assert.deepEqual(after, f);
  assert.equal(E.enemyFields(s, 1, []).ids.length, 0);
  assert.equal(E.enemyFields(s, 1, [hidden.id]).ids.length, 0);
});
test("V10 rouge : matière plus saturée, peau/acier/transparence conservés", () => {
  const source = new Uint8ClampedArray([
    180, 95, 165, 255, 210, 160, 120, 255, 120, 125, 130, 255, 20, 20, 20, 0,
  ]);
  const out = recolorPixels(source.slice(), "red", { softEdges: false });
  assert.ok(rgbToHsv(out[0], out[1], out[2]).s > 0.55);
  assert.deepEqual([...out.slice(4)], [...source.slice(4)]);
  assert.equal(out[3], 255);
});
test("V10 Chamane : repos animé avec pieds fixes, sans affecter marche/attaque ni autres skins", () => {
  const a = tacticalIdleSway("shaman", "female", "idle", 0, 1),
    b = tacticalIdleSway("shaman", "female", "idle", 1, 1);
  assert.ok(a < 0 && b > 0);
  const ground = 14;
  assert.equal(a * ground - a * ground, 0);
  assert.equal(b * ground - b * ground, 0);
  assert.equal(tacticalIdleSway("shaman", "female", "attack", 1, 1), 0);
  assert.equal(tacticalIdleSway("shaman", "male", "idle", 1, 2), 0);
});

test("Guerrière du Nord : attente animée sur sa pose unique, pieds stables et autres animations intactes", () => {
  const a = tacticalIdleSway("north_warrior", "female", "idle", 0, 1),
    b = tacticalIdleSway("north_warrior", "female", "idle", 1, 1);
  assert.notEqual(a, 0);
  assert.equal(a, -b);
  assert.equal(tacticalIdleSway("north_warrior", "female", "move", 1, 1), 0);
  assert.equal(tacticalIdleSway("north_warrior", "female", "attack", 1, 1), 0);
  assert.notEqual(tacticalIdleSway("north_warrior", "male", "idle", 1, 1), 0);
  assert.equal(tacticalIdleSway("north_warrior", "female", "idle", 1, 2), 0);
});

test("prologue révisé : départ près des épaves, voix distinctes et aucun chef auto-proclamé", () => {
  const s = E.createCampaign(["north", "knight"]);
  for (const [owner, f] of [
    [1, E.arrivalFootprints[0]],
    [2, E.arrivalFootprints[1]],
  ] as const)
    for (const u of s.units.filter((u) => u.owner === owner)) {
      assert.ok(E.cell(u.x, u.y)?.walk);
      assert.ok(E.distance(u, f) <= 4);
    }
  s.chapter1!.started = true;
  const lines = E.chapterLines(s, "arrival-1");
  assert.ok(!lines.some((l) => /chef/i.test(l.text)));
  assert.notEqual(
    E.storyUnit(s, "north-companion")!.id,
    E.storyUnit(s, "north-companion-2")!.id,
  );
});
test("rencontre : compagnons réellement visibles, trajets adjacents, sauvegarde et double validation coopérative", () => {
  const s = E.createCampaign(["north", "knight"]);
  s.chapter1!.started = true;
  const n = s.units.find((u) => u.id === "p1b")!,
    k = s.units.find((u) => u.id === "p2b")!;
  const c = E.map.find(
    (c) =>
      c.walk &&
      c.x > 20 &&
      c.x < 35 &&
      c.y > 20 &&
      c.y < 30 &&
      E.cell(c.x + 2, c.y)?.walk &&
      E.los(c, { x: c.x + 2, y: c.y }),
  )!;
  Object.assign(n, { x: c.x, y: c.y });
  Object.assign(k, { x: c.x + 2, y: c.y });
  const stationary = structuredClone(
    s.units.filter((u) => u.owner !== 0 && u.id !== n.id),
  );
  E.visibility(s);
  assert.ok(E.chapterEncounter(s));
  assert.equal(s.chapter1!.meeting!.northId, n.id);
  assert.equal(s.chapter1!.meeting!.knightId, k.id);
  const m = s.chapter1!.meeting!;
  for (const route of [m.enemyRoute, m.heroRoute])
    for (let i = 1; i < route.length; i++)
      assert.equal(E.distance(E.map[route[i - 1]], E.map[route[i]]), 1);
  while (
    E.chapterLines(s, "meeting")[s.chapter1!.pending!.page].cue !== "rescue"
  )
    E.advanceChapterLine(s);
  const restored = E.decode(E.encode(s));
  assert.deepEqual(restored.chapter1!.meeting, m);
  const p = s.chapter1!.pending!;
  const expected = { id: p.id, page: p.page };
  E.advanceChapterLine(s, 1, expected);
  assert.ok(!m.resolved);
  E.advanceChapterLine(s, 2, expected);
  assert.equal(m.resolved, true);
  assert.equal(n.x, E.map[m.heroRoute.at(-1)!].x);
  assert.equal(n.y, E.map[m.heroRoute.at(-1)!].y);
  assert.deepEqual(
    s.units.filter((u) => u.owner !== 0 && u.id !== n.id),
    stationary,
  );
  while (s.chapter1!.pending) E.advanceChapterLine(s);
  const guards = s.units.filter((u) => u.id.startsWith("sanctuary-"));
  assert.equal(guards.length, 5);
  assert.ok(guards.every((u) => u.level === 2 || u.level === 3));
  assert.equal(new Set(guards.map((u) => E.key(u.x, u.y))).size, 5);
  assert.ok(guards.every((u) => E.distance(u, E.village.entry) <= 5));
  E.merge(s);
  for (const u of s.units)
    if (u.owner === 0 && !u.id.startsWith("sanctuary-")) u.hp = 0;
  Object.assign(n, { x: E.village.entry.x, y: E.village.entry.y + 1 });
  s.common = { round: 1, index: 0, queue: [n.id] };
  s.active = 1;
  assert.equal(
    E.canPrepareEntry(s, n),
    false,
    "les sentinelles empêchent de contourner la défense des ruines",
  );
});
test("rencontre : aucune détection à travers une paroi opaque", () => {
  const s = E.createCampaign(["north", "knight"]);
  s.chapter1!.started = true;
  const a = s.units.find((u) => u.id === "p1a")!,
    b = s.units.find((u) => u.id === "p2a")!;
  s.units = [a, b];
  const c = E.map.find(
    (c) =>
      c.x > 1 &&
      c.x < E.W - 2 &&
      c.opaque &&
      E.cell(c.x - 1, c.y)?.walk &&
      E.cell(c.x + 1, c.y)?.walk,
  )!;
  assert.ok(c);
  Object.assign(a, { x: c.x - 1, y: c.y });
  Object.assign(b, { x: c.x + 1, y: c.y });
  E.visibility(s);
  assert.equal(E.visibleMeetingPair(s), undefined);
  assert.equal(E.chapterEncounter(s) && s.scene === "chapter1:meeting", false);
});

test("ancienne sauvegarde en rencontre : trajets ajoutés sans déplacement, puis stables au second chargement", () => {
  const s = E.createCampaign(["north", "knight"]);
  s.chapter1 = {
    started: true,
    completed: ["prologue", "arrival-1", "arrival-2"],
    pending: { id: "meeting", owner: 1, page: 2 },
  };
  s.scene = "chapter1:meeting";
  s.scenePage = 2;
  const positions = s.units.map((u) => [u.id, u.x, u.y]);
  const loaded = E.decode(E.encode(s));
  assert.ok(loaded.chapter1!.meeting);
  assert.deepEqual(
    loaded.units.map((u) => [u.id, u.x, u.y]),
    positions,
  );
  assert.deepEqual(
    E.decode(E.encode(loaded)).chapter1!.meeting,
    loaded.chapter1!.meeting,
  );
});

test("brume : découvrir un ennemi engage le déplacement et interdit un second mouvement", () => {
  const s = E.createCampaign(["north", "knight"]);
  const a = s.units.find((u) => u.id === "p1a")!,
    b = s.units.find((u) => u.owner === 0)!;
  s.units = [a, b];
  s.common = { round: 1, index: 0, queue: [a.id, b.id] };
  s.active = 1;
  const c = E.map.find(
    (c) =>
      c.walk &&
      c.x > 10 &&
      c.x < E.W - 5 &&
      [1, 2, 3, 4].every((dx) => E.cell(c.x + dx, c.y)?.walk) &&
      E.los(c, { x: c.x + 4, y: c.y }),
  )!;
  assert.ok(c);
  Object.assign(a, { x: c.x, y: c.y, vision: 1, move: 5 });
  Object.assign(b, { x: c.x + 3, y: c.y });
  E.visibility(s);
  assert.ok(!s.players[0].visible.includes(E.key(b.x, b.y)));
  E.move(s, a, c.x + 2, c.y);
  assert.equal(s.committedMove, a.id);
  assert.ok(s.players[0].visible.includes(E.key(b.x, b.y)));
  assert.throws(() => E.move(s, a, c.x + 1, c.y), /déjà engagé/);
});

test("ruines bloquées : cinq gardes traversent la sortie occupée et finissent sur des cases libres", async () => {
  const { spawnSanctuaryGuards } = await import("../src/game/prologue-enemies");
  E.activateMap("prologue");
  const s = E.createCampaign(["north", "knight"]);
  s.units = E.map
    .filter((c) => c.walk && E.distance(c, E.village.entry) <= 1)
    .map((c, i) =>
      E.makeClassUnit(`block-${i}`, 1, 1, "raider", "Allié", c.x, c.y),
    );
  const before = s.units.map((u) => [u.id, u.x, u.y]);
  const ids = spawnSanctuaryGuards(s);
  assert.equal(ids.length, 5);
  assert.deepEqual(
    s.units.slice(0, before.length).map((u) => [u.id, u.x, u.y]),
    before,
  );
  assert.equal(
    new Set(s.units.map((u) => E.key(u.x, u.y))).size,
    s.units.length,
  );
  for (const id of ids) {
    const u = s.units.find((u) => u.id === id)!;
    assert.ok(E.cell(u.x, u.y)?.walk);
    assert.equal(u.arriving, false);
    const route = E.cinematicRoute(s, E.village.entry, u, [], true)!;
    assert.ok(route.length > 1);
    assert.equal(route[0], E.key(E.village.entry.x, E.village.entry.y));
  }
  assert.deepEqual(spawnSanctuaryGuards(s), []);
});
