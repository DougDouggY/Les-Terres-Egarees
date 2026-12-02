import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
import { chapterArmyLevel } from "../src/game/chapter-difficulty";
import {
  createMeeting,
  finishMeetingRescue,
} from "../src/game/prologue-meeting";
import { createAllianceReview } from "../src/game/alliance-review";
import { groundedIdleClass } from "../src/sprites/idle-motion";
import { mixedEffectVolume } from "../src/audio-mix";
function corridor() {
  const s = E.createCampaign(["north", "knight"]);
  const a = s.units.find((u) => u.owner === 1)!;
  const b = s.units.find((u) => u.owner === 0)!;
  s.units = [a, b];
  const c = E.map.find(
    (c) =>
      c.walk &&
      c.x > 8 &&
      [1, 2, 3, 4, 5].every((n) => E.cell(c.x + n, c.y)?.walk) &&
      E.los(c, { x: c.x + 5, y: c.y }),
  )!;
  Object.assign(a, { x: c.x, y: c.y, vision: 3, move: 5 });
  Object.assign(b, { x: c.x + 5, y: c.y });
  E.visibility(s);
  return { s, a, b, c };
}
test("découverte à distance : déplacement annulable ; contact adjacent caché : surpris", () => {
  let { s, a, b, c } = corridor();
  E.move(s, a, c.x + 2, c.y);
  assert.ok(s.players[0].visible.includes(E.key(b.x, b.y)));
  assert.notEqual(s.committedMove, a.id);
  ({ s, a, b, c } = corridor());
  E.move(s, a, c.x + 4, c.y);
  assert.equal(s.committedMove, a.id);
});
test("difficulté : niveau médian de l’armée, réserve incluse, PNJ exclus, borne prudente", () => {
  const s = E.createCampaign(["north", "knight"]);
  s.units = s.units.filter((u) => u.owner !== 0);
  s.units.forEach((u) => (u.level = 5));
  assert.equal(chapterArmyLevel(s), 5);
  s.units[0].level = 10;
  assert.equal(chapterArmyLevel(s), 5);
  s.units.forEach((u) => (u.level = 1));
  assert.equal(chapterArmyLevel(s), 3);
});
test("sauvetage : aucune statistique, invulnérabilité ou blessure scénarisée conservée", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginPrologue(s);
  const n = s.units.find((u) => u.owner === 1)!,
    k = s.units.find((u) => u.owner === 2)!;
  Object.assign(n, { x: 10, y: 15 });
  Object.assign(k, { x: 12, y: 15 });
  const before = structuredClone(k);
  s.chapter1!.meeting = createMeeting(s, { north: n, knight: k });
  finishMeetingRescue(s);
  assert.deepEqual(k, before);
  assert.equal(s.merged, false);
  const foe = s.units.find((u) => u.owner === 0)!;
  const strike = {
    attacker: foe.id,
    defender: k.id,
    damage: 3,
    hit: true,
    critical: false,
    parried: false,
    hpAfter: k.hp - 3,
  };
  E.applyStrike(s, strike as any);
  assert.equal(k.hp, before.hp - 3);
});
test("butin : échange atomique, erreur ne jette rien, choix consomme définitivement le reste", () => {
  const s = createAllianceReview();
  E.upgradeCampaignEquipment(s);
  s.scene = null;
  const u = s.units.find((u) => u.owner === 1 && !u.campAlly)!;
  u.potions = Math.max(0, 4 - u.equipment!.items.length);
  const queue = E.salvageQueue(s);
  queue.push({
    actor: u.id,
    enemy: "missing",
    items: [{ id: "sword", uses: 0 }, { id: "bandages" }],
  });
  const raw = JSON.stringify(s);
  assert.throws(() => E.exchangeCampLoot(s, [0, 1], [], true));
  assert.equal(JSON.stringify(s), raw);
  E.exchangeCampLoot(s, [0], [0], true);
  const actor = s.units.find((t) => t.id === u.id)!;
  assert.equal(E.campInventory(actor).length, 4);
  assert.equal(E.salvageQueue(s).length, 0);
  assert.throws(() => E.exchangeCampLoot(s, [1], [], true));
});
test("novices respirent ; clic divisé par quatre et autres effets atténués", () => {
  assert.equal(groundedIdleClass("squire"), true);
  assert.equal(groundedIdleClass("young_viking"), true);
  assert.equal(mixedEffectVolume(1, "menu-confirm"), 0.06);
  assert.equal(mixedEffectVolume(1, "sword"), 0.68 * 0.4);
});
test("initiative : les probabilités de classe produisent des gains sur une cohorte de niveaux", () => {
  const s = E.createCampaign(["north", "knight"]);
  const u = s.units.find((u) => u.owner === 1)!;
  let gains = 0;
  for (let i = 1; i <= 200; i++) {
    const t = structuredClone(u),
      rng = { seed: i * 7919 };
    const before = t.initiative;
    E.gainLevel(rng, t);
    gains += t.initiative - before;
  }
  assert.ok(gains > 15 && gains < 180, `${gains} gains sur 200`);
});
