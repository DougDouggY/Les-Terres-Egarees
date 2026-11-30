import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newLobby,
  applyLobbyIntent,
  playerName,
  complementaryFactions,
  type LobbyState,
  type PartySetup,
} from "../src/network/lobby";
import { compatiblePortraits } from "../src/data/portraits";
const apply = applyLobbyIntent;
function chosen() {
  let s = apply(newLobby("Alice"), 2, { kind: "join", name: "Basile" });
  s = apply(s, 1, { kind: "choose", faction: "north" });
  return apply(s, 2, { kind: "choose", faction: "knight" });
}
function confirmed() {
  let s = chosen();
  for (const o of [1, 2] as const)
    s = apply(s, o, { kind: "ready", assignment: s.assignment });
  for (const o of [1, 2] as const)
    s = apply(s, o, { kind: "confirm", assignment: s.assignment });
  return s;
}
function party(s: LobbyState, o: 1 | 2): PartySetup {
  const f = s.choices[o - 1]!;
  return {
    hero: {
      faction: f,
      gender: "male",
      name: o === 1 ? "Eirik" : "Maël",
      classId: f === "north" ? "raider" : "man_at_arms",
      portraitId: compatiblePortraits(f, "male")[0].id,
    },
    companions: f === "north" ? ["bryn", "runa"] : ["gaspard"],
  };
}
test("salon : noms obligatoires, bornés et distincts des noms des héros", () => {
  assert.throws(() => playerName("  "));
  assert.throws(() => playerName("x".repeat(33)));
  assert.equal(playerName("  Élise du Nord  "), "Élise du Nord");
  const s = newLobby("Alice");
  assert.deepEqual(s.names, ["Alice", null]);
  assert.deepEqual(s.choices, [null, null]);
});
test("salon : les deux pions peuvent choisir le même camp mais ne peuvent pas continuer", () => {
  let s = apply(newLobby("Alice"), 2, { kind: "join", name: "Basile" });
  s = apply(s, 1, { kind: "choose", faction: "north" });
  s = apply(s, 2, { kind: "choose", faction: "north" });
  assert.deepEqual(s.choices, ["north", "north"]);
  assert.equal(complementaryFactions(s), false);
  assert.throws(() => apply(s, 1, { kind: "ready", assignment: s.assignment }));
  s = apply(s, 2, { kind: "choose", faction: null });
  assert.deepEqual(s.choices, ["north", null]);
});
test("salon : les mouvements partagés conservent les accords", () => {
  let s = chosen();
  const assignment = s.assignment;
  s = apply(s, 1, { kind: "ready", assignment });
  s = apply(s, 2, { kind: "pawn-drag", position: { x: 0.8, y: 0.4 } });
  assert.deepEqual(s.pawnDrags, [null, { x: 0.8, y: 0.4 }]);
  assert.throws(() =>
    apply(s, 1, { kind: "pawn-drag", position: { x: Infinity, y: 0.5 } }),
  );
  s = apply(s, 2, { kind: "choose", faction: "knight" });
  assert.deepEqual(s.pawnDrags, [null, null]);
  assert.equal(s.ready[0], true);
});
test("salon : chacun doit appuyer sur Suivant, puis confirmer ; aucun premier clic ne suffit", () => {
  let s = chosen();
  const assignment = s.assignment;
  s = apply(s, 1, { kind: "ready", assignment });
  assert.equal(s.stage, "factions");
  s = apply(s, 2, { kind: "ready", assignment });
  assert.equal(s.stage, "confirm");
  s = apply(s, 2, { kind: "confirm", assignment });
  assert.equal(s.stage, "confirm");
  s = apply(s, 1, { kind: "confirm", assignment });
  assert.equal(s.stage, "creation");
});
test("salon : déplacer un pion invalide les deux accords ; une ancienne confirmation est refusée", () => {
  let s = chosen();
  const old = s.assignment;
  s = apply(s, 1, { kind: "ready", assignment: old });
  s = apply(s, 2, { kind: "choose", faction: null });
  assert.deepEqual(s.ready, [false, false]);
  assert.deepEqual(s.confirmed, [false, false]);
  assert.throws(() => apply(s, 1, { kind: "ready", assignment: old }));
});
test("salon : le retour de confirmation est commun et conserve les pions", () => {
  let s = chosen();
  for (const o of [1, 2] as const)
    s = apply(s, o, { kind: "ready", assignment: s.assignment });
  const choices = [...s.choices];
  s = apply(s, 2, { kind: "back" });
  assert.equal(s.stage, "factions");
  assert.deepEqual(s.choices, choices);
  assert.deepEqual(s.ready, [false, false]);
});
test("salon : faction et personnages avancés ne peuvent pas être substitués par l’invité", () => {
  const s = confirmed(),
    p = party(s, 2);
  assert.throws(() =>
    apply(s, 2, {
      kind: "party",
      assignment: s.assignment,
      party: { ...p, hero: { ...p.hero, faction: "north" } },
    }),
  );
  assert.throws(() =>
    apply(s, 2, {
      kind: "party",
      assignment: s.assignment,
      party: { ...p, hero: { ...p.hero, classId: "royal_guard" } },
    }),
  );
  assert.deepEqual(s.parties, [null, null]);
});
test("salon : portrait et compagnons sont vérifiés avec les catalogues officiels", () => {
  const s = confirmed(),
    p = party(s, 2);
  assert.throws(() =>
    apply(s, 2, {
      kind: "party",
      assignment: s.assignment,
      party: { ...p, hero: { ...p.hero, portraitId: "missing" } },
    }),
  );
  assert.throws(() =>
    apply(s, 2, {
      kind: "party",
      assignment: s.assignment,
      party: { ...p, companions: ["bryn"] },
    }),
  );
});
test("salon : chaque groupe est conservé séparément et la partie attend les deux", () => {
  let s = confirmed();
  const a = party(s, 1),
    b = party(s, 2);
  s = apply(s, 2, { kind: "party", assignment: s.assignment, party: b });
  assert.equal(s.stage, "creation");
  assert.equal(s.parties[0], null);
  s = apply(s, 1, { kind: "party", assignment: s.assignment, party: a });
  assert.equal(s.stage, "departure");
  const parties = structuredClone(s.parties);
  s = apply(s, 1, { kind: "departure-complete", assignment: s.assignment });
  assert.equal(s.stage, "departure");
  s = apply(s, 2, { kind: "departure-complete", assignment: s.assignment });
  assert.equal(s.stage, "starting");
  assert.deepEqual(s.parties, parties);
  assert.deepEqual(
    s.parties.map((p) => p!.hero.name),
    ["Eirik", "Maël"],
  );
  assert.deepEqual(s.names, ["Alice", "Basile"]);
});
test("salon : chaque couleur reste propre à son joueur et les doublons sont refusés", () => {
  let s = confirmed();
  s = apply(s, 1, { kind: "color", color: "green" });
  s = apply(s, 2, { kind: "color", color: "orange" });
  assert.equal(s.colors.player1, "green");
  assert.equal(s.colors.player2, "orange");
  assert.throws(() => apply(s, 2, { kind: "color", color: "green" }));
  assert.equal(s.colors.player2, "orange");
});

test("salon : nouveaux codes de quatre lettres et anciens codes encore acceptés", async () => {
  const { CoopRoom } = await import("../src/network/room");
  const make = (code?: string) =>
    new CoopRoom(
      true,
      code,
      () => {},
      () => {},
    );
  for (let i = 0; i < 20; i++) assert.match(make().code, /^[A-Z]{4}$/);
  assert.equal(make("abcd").code, "ABCD");
  assert.equal(make("ABCDEF1234").code, "ABCDEF1234");
  assert.throws(() => make("1234"));
  assert.throws(() => make("ABC"));
});

test("salon : on ne peut pas terminer une cinématique avant les deux groupes prêts", () => {
  const s = confirmed();
  assert.throws(() =>
    apply(s, 1, { kind: "departure-complete", assignment: s.assignment }),
  );
});
