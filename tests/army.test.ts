import { test } from "node:test";
import assert from "node:assert/strict";
import { createAllianceReview } from "../src/game/alliance-review";
import {
  armyRoster,
  setArmyReserve,
  addArmyRecruit,
  deploymentLimit,
} from "../src/game/army";
import {
  beginAlliancePostlude,
  upgradeAlliancePostlude,
} from "../src/game/alliance-postlude";
import { makeClassUnit } from "../src/game/units";
import { encode, decode } from "../src/game/save";
import { isTenseDialogue, mixedEffectVolume } from "../src/audio-mix";
test("réserve : propriété, PV, expérience et matériel conservés sans présence sur la carte", () => {
  const s = createAllianceReview(),
    u = s.units.find((u) => u.owner === 1 && !u.leader && !u.campAlly)!;
  u.xp = 47;
  u.hp = Math.max(1, u.hp - 3);
  const before = {
    hp: u.hp,
    xp: u.xp,
    level: u.level,
    equipment: JSON.stringify(u.equipment),
  };
  const total = armyRoster(s, 1).length;
  assert.equal(setArmyReserve(s, 2, u.id, true), false);
  assert.equal(setArmyReserve(s, 1, u.id, true), true);
  assert.ok(!s.units.some((t) => t.id === u.id));
  assert.equal(armyRoster(s, 1).length, total);
  assert.ok(!s.common.queue.includes(u.id));
  const loaded = decode(encode(s));
  assert.equal(loaded.armyReserve!.length, 1);
  assert.equal(setArmyReserve(loaded, 1, u.id, false), true);
  const back = loaded.units.find((t) => t.id === u.id)!;
  assert.deepEqual(
    {
      hp: back.hp,
      xp: back.xp,
      level: back.level,
      equipment: JSON.stringify(back.equipment),
    },
    before,
  );
  s.phase = "battle";
  assert.equal(setArmyReserve(s, 1, u.id, false), false);
});
test("recrutement : l’effectif total peut dépasser les six places de déploiement par joueur", () => {
  const s = createAllianceReview();
  for (let i = 0; i < 8; i++)
    addArmyRecruit(
      s,
      makeClassUnit("new-" + i, 1, 1, "raider", "Volontaire", 1, 18),
    );
  assert.equal(
    s.units.filter((u) => u.owner === 1 && !u.campAlly && u.hp > 0).length,
    deploymentLimit,
  );
  assert.ok(s.armyReserve!.length > 0);
  const u = s.armyReserve![0];
  assert.equal(setArmyReserve(s, 1, u.id, false), false);
  assert.doesNotThrow(() => decode(encode(s)));
});
test("recrues : dix options, niveaux alignés sur l’armée et migration des choix non confirmés", () => {
  const s = createAllianceReview();
  beginAlliancePostlude(s);
  const p = s.alliancePostlude!;
  assert.equal(p.quota, 3);
  assert.equal(p.candidates.length, 10);
  assert.ok(p.candidates.slice(1).every((u) => u.level === 5));
  p.candidates = p.candidates.slice(0, 8);
  p.version = undefined;
  p.quota = 2;
  p.claims = { "c2-recruit-0": 1 };
  p.ready = [1];
  const seed = s.seed;
  upgradeAlliancePostlude(s);
  assert.equal(p.quota, 3);
  assert.equal(p.candidates.length, 10);
  assert.equal(p.claims["c2-recruit-0"], 1);
  assert.deepEqual(p.ready, []);
  assert.equal(s.seed, seed);
  const copy = JSON.stringify(p);
  upgradeAlliancePostlude(s);
  assert.equal(JSON.stringify(p), copy);
});
test("audio : tension uniquement dans les confrontations et clic plus discret", () => {
  assert.equal(isTenseDialogue("c1-travelers"), true);
  assert.equal(
    isTenseDialogue("c2-camp", [
      { text: "Attention ! Ce soldat porte une torche." },
    ]),
    true,
  );
  assert.equal(isTenseDialogue("c2-cave"), false);
  assert.equal(
    isTenseDialogue("c2-camp", [{ text: "Il y a du matériel ici." }]),
    false,
  );
  assert.ok(mixedEffectVolume(0.65, "menu-confirm", 0.35) < 0.07);
});
