import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CooperativeSession,
  campaignFingerprint,
  turnAuthority,
} from "../src/network/cooperative-session";
import { createCampaign, current } from "../src/game/campaign";
import type { Campaign } from "../src/game/types";
function fixture(owner: 1 | 2 = 2) {
  let s = createCampaign(["north", "knight"]);
  s.scene = null;
  s.phase = "battle";
  s.initiativeVersion = 2;
  s.common = { round: 1, index: 0, queue: [`p${owner}a`, "p1b"] };
  const sent: unknown[] = [],
    story: unknown[] = [],
    checkpoints: { campaign: Campaign; revision: number }[] = [];
  let stable = true;
  const session = new CooperativeSession({
    get: () => s,
    stable: () => stable,
    apply: (raw) => {
      s = JSON.parse(raw);
    },
    story: (...c) => story.push(c),
    status: () => {},
    checkpoint: (campaign, revision) =>
      checkpoints.push({ campaign: structuredClone(campaign), revision }),
  });
  const wire = session as any;
  wire.room = {
    connected: true,
    send: (m: unknown) => sent.push(m),
    close: () => {},
  };
  wire.initialized = true;
  wire.authority = owner;
  wire.last = campaignFingerprint(s);
  return {
    session,
    wire,
    sent,
    story,
    checkpoints,
    get: () => s,
    stable: (v: boolean) => (stable = v),
  };
}
test("coop : caméras et perspective ne constituent pas une action partagée", () => {
  const f = fixture(),
    s = f.get(),
    before = campaignFingerprint(s);
  s.active = 2;
  s.players[1].camera.x += 3;
  assert.equal(campaignFingerprint(s), before);
  assert.equal(turnAuthority(s), 2);
});
test("coop : une proposition du joueur 2 est acquittée une seule fois, les révisions obsolètes sont resynchronisées", () => {
  const f = fixture(),
    s = structuredClone(f.get());
  s.common.index = 1;
  f.wire.receive({ kind: "submit", base: 0, raw: JSON.stringify(s) });
  assert.equal(f.session.revision, 1);
  assert.equal(current(f.get())?.id, "p1b");
  const accepted = f.sent[0] as { kind: string; revision: number; raw: string };
  assert.equal(accepted.kind, "snapshot");
  assert.equal(accepted.revision, 1);
  assert.equal(JSON.parse(accepted.raw).common.index, 1);
  f.wire.receive({ kind: "submit", base: 0, raw: JSON.stringify(s) });
  assert.equal(f.session.revision, 1);
  assert.equal((f.sent[1] as any).kind, "snapshot");
});
test("coop : l’invité ne peut pas écrire pendant l’activation de l’hôte ni pendant une action inachevée", () => {
  for (const owner of [1, 2] as const) {
    const f = fixture(owner),
      raw = JSON.stringify({ ...f.get(), seed: 999 });
    if (owner === 2) f.stable(false);
    f.wire.receive({ kind: "submit", base: 0, raw });
    assert.notEqual(f.get().seed, 999);
    assert.equal(f.session.revision, 0);
  }
});
test("coop : commandes de dialogue obsolètes ou réservées à l’autre lecteur ignorées", () => {
  const f = fixture();
  f.get().scene = "chapter1:arrival-1";
  f.get().chapter1!.pending = { id: "arrival-1", owner: 1, page: 0 };
  f.wire.receive({
    kind: "story",
    command: { kind: "next", id: "arrival-1", page: 0 },
  });
  f.get().chapter1!.pending = { id: "c2-cave", owner: 1, page: 2 };
  f.wire.receive({
    kind: "story",
    command: { kind: "next", id: "c2-cave", page: 1 },
  });
  assert.equal(f.story.length, 0);
  f.wire.receive({
    kind: "story",
    command: { kind: "next", id: "c2-cave", page: 2 },
  });
  assert.equal(f.story.length, 1);
});

test("coop : choix de butin et succession du joueur 2 lui réservent la décision", () => {
  const f = fixture(1),
    s = f.get();
  s.equipmentSalvage = [{ actor: "p2a", enemy: "foe", items: [] }];
  assert.equal(turnAuthority(s), 2);
  delete s.equipmentSalvage;
  s.units.find((u) => u.id === "p2a")!.hp = 0;
  assert.equal(turnAuthority(s), 2);
});
test("coop : les alliés automatiques restent sous l’autorité de l’hôte", () => {
  const s = fixture(2).get();
  s.common.queue[0] = "p2b";
  current(s)!.campAlly = true;
  assert.equal(turnAuthority(s), 1);
});

import { PeerLiveness } from "../src/network/peer-liveness";
test("liaison : une minute sans message ne ferme pas un onglet en arrière-plan", () => {
  const w = new PeerLiveness(0);
  for (let t = 2000; t <= 90000; t += 2000) assert.equal(w.tick(t), "wait");
  w.observe(90000);
  assert.equal(w.tick(92000), "wait");
});
test("liaison : reprise après suspension locale demande une réponse plutôt que déconnecter", () => {
  const w = new PeerLiveness(0);
  assert.equal(w.tick(240000), "probe");
  assert.equal(w.tick(242000), "wait");
  w.observe(242000);
  assert.equal(w.tick(244000), "wait");
});
test("liaison : un partenaire muet est coupé après le délai et la sonde de confirmation", () => {
  const w = new PeerLiveness(0);
  for (let t = 2000; t < 180000; t += 2000) assert.equal(w.tick(t), "wait");
  assert.equal(w.tick(180000), "probe");
  for (let t = 182000; t < 200000; t += 2000) assert.equal(w.tick(t), "wait");
  assert.equal(w.tick(200000), "lost");
});
test("liaison : une réponse à la sonde annule la coupure", () => {
  const w = new PeerLiveness(0);
  for (let t = 2000; t <= 180000; t += 2000) w.tick(t);
  w.observe(190000);
  assert.equal(w.tick(192000), "wait");
});

test("lecture : acquittement de scène idempotent, arrivée parallèle, autorité inchangée avant les deux fins", async () => {
  const { acknowledgeScene } = await import("../src/network/story-reading");
  const f = fixture();
  const s = f.get();
  s.scene = "chapter1:arrival-1";
  s.chapter1!.pending = { id: "arrival-1", owner: 1, page: 0 };
  assert.equal(acknowledgeScene(s, 2, "arrival-1", 0), false);
  assert.equal(acknowledgeScene(s, 2, "arrival-1", 0), false);
  assert.deepEqual(s.chapter1!.pending.sceneReadBy, [2]);
  assert.equal(acknowledgeScene(s, 1, "arrival-1", 3), false);
  assert.equal(acknowledgeScene(s, 1, "arrival-1", 0), true);
  assert.equal(s.chapter1!.pending.page, 0);
  s.chapter1!.pending = { id: "ruins-1", owner: 1, page: 0 };
  assert.equal(acknowledgeScene(s, 2, "ruins-1", 0), false);
  assert.equal(acknowledgeScene(s, 1, "ruins-1", 0), true);
});

test("coop : un snapshot inchangé ne supprime pas le déplacement provisoire de l’invité", () => {
  const f = fixture(2);
  f.session.owner = 2;
  const authoritative = JSON.stringify(f.get());
  const actor = f.get().units.find((u) => u.id === "p2a")!;
  const oldX = actor.x;
  actor.x++;
  f.wire.receive({
    kind: "snapshot",
    build: "test",
    revision: 0,
    raw: authoritative,
  });
  assert.equal(f.get().units.find((u) => u.id === actor.id)!.x, oldX + 1);
  // A genuinely newer authoritative revision still applies.
  f.wire.receive({
    kind: "snapshot",
    build: "test",
    revision: 1,
    raw: authoritative,
  });
  assert.equal(f.get().units.find((u) => u.id === actor.id)!.x, oldX);
});

test("coop : une demande explicite renvoie l’état officiel sans réappliquer les récompenses", () => {
  const host = fixture(2),
    guest = fixture(2);
  guest.session.owner = 2;
  const submitted = structuredClone(host.get());
  submitted.common.index = 1;
  submitted.units[0].hp -= 2;
  submitted.units[3].xp += 5;
  host.wire.receive({
    kind: "submit",
    base: 0,
    raw: JSON.stringify(submitted),
  });
  guest.wire.receive(host.sent.at(-1));
  guest.get().units[0].hp = 1;
  guest.session.requestSync();
  host.wire.receive(guest.sent.at(-1));
  const reply = host.sent.at(-1);
  guest.wire.receive(reply);
  guest.wire.receive(reply);
  assert.deepEqual(guest.get().units, host.get().units);
  assert.equal(guest.get().units[3].xp, submitted.units[3].xp);
  assert.equal(host.session.revision, 1);
  assert.equal(guest.session.revision, 1);
});

test("coop : les PV, les morts et l’expérience sont sauvegardés seulement à la validation de l’action", () => {
  const host = fixture(1);
  const campaign = host.get();
  host.stable(false);
  campaign.units[4].hp = 0;
  campaign.units[0].xp += 5;
  host.session.flush();
  assert.equal(host.checkpoints.length, 0);
  assert.equal(host.sent.length, 0);
  campaign.common.index = 1;
  host.stable(true);
  host.session.flush();
  host.session.flush();
  assert.equal(host.checkpoints.length, 1);
  assert.equal(host.checkpoints[0].revision, 1);
  assert.equal(host.checkpoints[0].campaign.units[4].hp, 0);
  assert.equal(host.checkpoints[0].campaign.units[0].xp, campaign.units[0].xp);
  assert.equal(host.checkpoints[0].campaign.common.index, 1);
});
