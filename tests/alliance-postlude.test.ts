import { test } from "node:test";
import assert from "node:assert/strict";
import { createAllianceReview } from "../src/game/alliance-review";
import {
  beginAlliancePostlude,
  applyPostludeIntent,
  allianceCastleName,
  prepareResistanceReunion,
} from "../src/game/alliance-postlude";
import { encode, decode } from "../src/game/save";
import { CooperativeSession } from "../src/network/cooperative-session";
function fixture() {
  const s = createAllianceReview();
  assert.equal(beginAlliancePostlude(s, 2), true);
  return s;
}
function act(
  s: ReturnType<typeof fixture>,
  owner: 1 | 2,
  intent: Parameters<typeof applyPostludeIntent>[3],
) {
  return applyPostludeIntent(s, owner, s.alliancePostlude!.revision, intent);
}
function recruit(s: ReturnType<typeof fixture>) {
  for (const [owner, indices] of [
    [1, [0, 1]],
    [2, [2, 3]],
  ] as const)
    for (const i of indices)
      assert.equal(
        act(s, owner, { action: "claim", unit: `c2-recruit-${i}` }),
        true,
      );
  assert.equal(act(s, 1, { action: "ready" }), true);
  assert.equal(s.alliancePostlude!.stage, "recruit");
  assert.equal(act(s, 2, { action: "ready" }), true);
}
test("prisonniers : huit volontaires, jeune Viking niveau 1, autres niveaux simulés, quatre recrutés une seule fois après double accord", () => {
  const s = fixture(),
    initial = s.units.length;
  const p = s.alliancePostlude!;
  assert.equal(p.candidates.length, 10);
  assert.equal(p.candidates[0].classId, "young_viking");
  assert.equal(p.candidates[0].level, 1);
  assert.ok(
    p.candidates
      .slice(1)
      .every((u) => u.level === 5 && u.statRole === "recruitable"),
  );
  assert.equal(act(s, 1, { action: "ready" }), false);
  recruit(s);
  assert.equal(s.units.length, initial + 4);
  assert.equal(p.stage, "standards");
  assert.equal(act(s, 2, { action: "ready" }), false);
  assert.equal(s.units.filter((u) => u.id.startsWith("c2-recruit-")).length, 4);
  assert.deepEqual(decode(encode(s)).alliancePostlude, p);
});
test("réservations concurrentes, quota, révision obsolète et changement annulant les accords", () => {
  const s = fixture();
  act(s, 1, { action: "claim", unit: "c2-recruit-0" });
  assert.equal(act(s, 2, { action: "claim", unit: "c2-recruit-0" }), false);
  assert.equal(
    applyPostludeIntent(s, 2, 0, { action: "claim", unit: "c2-recruit-2" }),
    false,
  );
  act(s, 1, { action: "claim", unit: "c2-recruit-1" });
  assert.equal(act(s, 1, { action: "claim", unit: "c2-recruit-2" }), false);
  act(s, 1, { action: "ready" });
  act(s, 1, { action: "claim", unit: "c2-recruit-0" });
  assert.deepEqual(s.alliancePostlude!.ready, []);
});
test("nom commun, résistance séparée et croissance ultérieure idempotente", () => {
  const s = fixture();
  recruit(s);
  act(s, 1, { action: "advance" });
  act(s, 2, { action: "advance" });
  assert.equal(act(s, 1, { action: "name", name: "<script>" }), false);
  act(s, 1, { action: "name", name: "Les Veilleurs" });
  act(s, 1, { action: "ready" });
  act(s, 2, { action: "name", name: "L’Aube" });
  assert.deepEqual(s.alliancePostlude!.ready, []);
  act(s, 1, { action: "ready" });
  act(s, 2, { action: "ready" });
  assert.equal(s.allianceName, "L’Aube");
  act(s, 1, { action: "advance" });
  act(s, 2, { action: "advance" });
  assert.equal(s.alliancePostlude!.stage, "complete");
  assert.ok(s.units.every((u) => !u.campAlly));
  assert.ok(s.resistanceRoster!.length >= 4);
  assert.ok(s.resistanceRoster!.every((u) => u.campAlly && !u.neutralTeam));
  prepareResistanceReunion(s, 6);
  const before = JSON.stringify(s.resistanceRoster);
  prepareResistanceReunion(s, 6);
  assert.equal(JSON.stringify(s.resistanceRoster), before);
  assert.ok(s.resistanceRoster!.every((u) => u.level >= 6));
  assert.doesNotThrow(() => decode(encode(s)));
  for (const [n, castle] of [
    ["Les Veilleurs", "Château des Veilleurs"],
    ["Le Pacte", "Château du Pacte"],
    ["La Flamme", "Château de la Flamme"],
    ["Aube", "Château d’Aube"],
    ["L’Alliance", "Château de l’Alliance"],
  ])
    assert.equal(allianceCastleName(n), castle);
});
test("prison brûlée : aucun recrutement, ancienne sauvegarde complétée sans duplication et données invalides refusées", () => {
  const s = createAllianceReview();
  s.campBattle!.prison = "burned";
  s.campBattle!.burned.push("prison");
  beginAlliancePostlude(s);
  assert.equal(s.alliancePostlude!.stage, "name");
  assert.equal(s.alliancePostlude!.candidates.length, 0);
  assert.equal(beginAlliancePostlude(s), false);
  const raw = JSON.parse(encode(s));
  raw.alliancePostlude.quota = 50;
  assert.throws(() => decode(JSON.stringify(raw)));
});
test("coop : les choix de recrutement du partenaire sont transmis hors dialogue et sans déléguer le bilan", () => {
  const s = fixture(),
    sent: unknown[] = [];
  const session = new CooperativeSession({
    get: () => s,
    stable: () => true,
    apply: () => {},
    story: (owner, c) => {
      if (c.kind === "postlude")
        applyPostludeIntent(s, owner, c.revision, c.intent);
    },
    status: () => {},
  });
  const wire = session as any;
  wire.room = {
    connected: true,
    send: (m: unknown) => sent.push(m),
    close: () => {},
  };
  wire.initialized = true;
  wire.receive({
    kind: "story",
    command: {
      kind: "postlude",
      revision: 0,
      intent: { action: "claim", unit: "c2-recruit-2" },
    },
  });
  assert.equal(s.alliancePostlude!.claims["c2-recruit-2"], 2);
  assert.ok(sent.length);
  wire.receive({
    kind: "story",
    command: {
      kind: "postlude",
      revision: 0,
      intent: { action: "claim", unit: "c2-recruit-3" },
    },
  });
  assert.equal(s.alliancePostlude!.claims["c2-recruit-3"], undefined);
});

test("quota alternatif : trois choix chacun, deux volontaires pour Rodéric", () => {
  const s = createAllianceReview();
  beginAlliancePostlude(s, 3);
  for (const owner of [1, 2] as const)
    for (let i = (owner - 1) * 3; i < owner * 3; i++)
      assert.equal(
        act(s, owner, { action: "claim", unit: `c2-recruit-${i}` }),
        true,
      );
  act(s, 1, { action: "ready" });
  act(s, 2, { action: "ready" });
  assert.equal(Object.keys(s.alliancePostlude!.claims).length, 6);
  assert.equal(
    s.alliancePostlude!.candidates.filter(
      (u) => !s.alliancePostlude!.claims[u.id],
    ).length,
    4,
  );
});

test("les noms et portraits des deux contacts n’apparaissent qu’à la libération de la prison", async () => {
  const E = await import("../src/engine");
  const { dialogueCast } = await import("../src/ui/dialogue-presentation");
  const s = createAllianceReview();
  s.campBattle!.prison = "locked";
  s.campBattle!.stage = "cleared";
  s.phase = "battle";
  const u = s.units.find((u) => u.owner === 1 && u.leader)!;
  u.x = 5;
  u.y = 18;
  s.active = 1;
  s.common.queue = [u.id];
  s.common.index = 0;
  assert.equal(s.resistanceRoster, undefined);
  E.requestPillage(s, u);
  assert.equal(s.campBattle!.prison, "freed");
  const lines = E.chapterLines(s, "c2-camp");
  for (const id of ["c2-prisoner-haldor", "c2-prisoner-soren"]) {
    const index = lines.findIndex((l) => l.unitId === id);
    assert.ok(index >= 0);
    assert.ok(dialogueCast(s, lines, index).some((p) => p.key === id));
  }
  assert.doesNotThrow(() => decode(encode(s)));
});
