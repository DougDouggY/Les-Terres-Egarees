import { ecorcheurs } from "../src/data/ecorcheurs";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../src/engine";
import { TrophyStore, trophyStorageKey } from "../src/profile/trophies";
import { trophyDefinitions } from "../src/data/trophies";
const memory = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => {
      items.set(k, v);
    },
  };
};
test("catalogue fourni, identifiants uniques et objectifs réalisables", () => {
  assert.ok(trophyDefinitions.length >= 70);
  assert.equal(
    new Set(trophyDefinitions.map((t) => t.id)).size,
    trophyDefinitions.length,
  );
  assert.ok(trophyDefinitions.some((t) => t.hidden && t.id === "geraud"));
});
test("persistance indépendante : compteurs partagés entre parties, pas de doublon au rechargement", () => {
  const storage = memory(),
    store = new TrophyStore(storage);
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "partie-1");
  E.trophyEvent(s, "kills-sans", 10);
  assert.ok(store.observe(s.trophyJournal!).includes("kills-sans-10"));
  assert.deepEqual(store.observe(s.trophyJournal!), []);
  const replay = structuredClone(s.trophyJournal!);
  replay.counters["kills-sans"] = 5;
  store.observe(replay);
  assert.equal(store.read().totals["kills-sans"], 10);
  const next = {
    runId: "partie-2",
    counters: { "kills-sans": 3 },
    claimed: [],
  };
  store.observe(next);
  assert.equal(new TrophyStore(storage).read().totals["kills-sans"], 13);
});
test("réinitialisation : sauvegardes intactes, trophées effacés, ancien progrès non réattribué", () => {
  const storage = memory(),
    store = new TrophyStore(storage);
  storage.setItem("lte-save", "partie à conserver");
  const j = {
    runId: "test",
    counters: { kills: 10, geraud: 1 },
    claimed: ["geraud"],
  };
  store.observe(j);
  store.reset();
  assert.equal(storage.getItem("lte-save"), "partie à conserver");
  assert.deepEqual(store.read().unlocked, {});
  assert.deepEqual(store.observe(j), []);
  j.counters.kills++;
  store.observe(j);
  assert.equal(store.read().totals.kills, 1);
  assert.ok(!store.read().unlocked.geraud);
});
test("essais exclus, événements narratifs une fois et journal conservé au chargement", () => {
  for (const field of ["sandbox", "unitReview", "developmentTest"]) {
    const s = E.createCampaign(["north", "knight"]);
    (s as any)[field] = true;
    E.beginTrophyJournal(s, "x");
    assert.equal(s.trophyJournal, undefined);
  }
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "joueurs");
  s.chapter1 = { started: true, completed: [], complete: true };
  E.observeStoryTrophies(s);
  E.observeStoryTrophies(s);
  assert.equal(s.trophyJournal!.counters["storm-drakkar"], 1);
  assert.deepEqual(E.decode(E.encode(s)).trophyJournal, s.trophyJournal);
});
test("une mort réelle compte une fois ; aucune progression sur simulation non appliquée", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "combat");
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  const hit: E.Strike = {
    attacker: a.id,
    defender: b.id,
    damage: b.hp,
    hpAfter: 0,
    hit: true,
    critical: true,
    blocked: false,
  };
  E.applyStrike(s, hit);
  E.applyStrike(s, hit);

  assert.equal(s.trophyJournal!.counters["kills-sans"], 1);
  assert.equal(s.trophyJournal!.counters.critical, 1);
});
test("stockage indisponible ou corrompu : erreur explicite, reset explicite récupérable", () => {
  const storage = memory();
  storage.setItem(trophyStorageKey, "invalide");
  const store = new TrophyStore(storage);
  assert.throws(() => store.read());
  store.reset();
  assert.deepEqual(store.read().totals, {});
  const failing = new TrophyStore({
    getItem: () => null,
    setItem: () => {
      throw Error("quota");
    },
  });
  assert.throws(() =>
    failing.observe({ runId: "x", counters: { kills: 1 }, claimed: [] }),
  );
});

test("lecture répétée sans événement n’écrit pas le stockage", () => {
  let writes = 0;
  const storage = memory();
  const store = new TrophyStore({
    getItem: storage.getItem,
    setItem: (k, v) => {
      writes++;
      storage.setItem(k, v);
    },
  });
  const journal = {
    runId: "stable",
    counters: { "kills-sans": 3 },
    claimed: [],
  };
  store.observe(journal);
  const first = writes;
  for (let i = 0; i < 100; i++) store.observe(journal);
  assert.equal(writes, first);
});
test("soins, bandages et gains de niveau alimentent les compteurs réels", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "soutien");
  s.phase = "battle";
  s.scene = null;
  const a = s.units.find((u) => u.owner === 1)!,
    t = s.units.find((u) => u.owner === 1 && u !== a)!;
  E.assignClass(a, "shaman");
  a.x = 10;
  a.y = 10;
  t.x = 10;
  t.y = 11;
  t.hp = t.maxHp - 4;
  s.common = { round: 1, index: 0, queue: [a.id] };
  s.active = 1;
  E.healTarget(s, a, t);
  assert.equal(s.trophyJournal!.counters.heals, 1);
  assert.equal(s.trophyJournal!.counters["healing-hp"], 4);
  t.hp -= 2;
  a.potions = 1;
  E.heal(s, a, t);
  assert.equal(s.trophyJournal!.counters.bandages, 1);
  assert.equal(s.trophyJournal!.counters["healing-hp"], 6);
  a.xp = 99;
  E.applyXp(s, {
    strikes: [],
    xp: [{ id: a.id, amount: 1, before: 99, level: true }],
  });
  assert.equal(s.trophyJournal!.counters.levelups, 1);
});

test("catalogue réel : raretés, évolutions exhaustives, trophées différés exclus du légendaire", async () => {
  const { evolutionTrophyEdges } = await import("../src/data/trophies");
  assert.equal(evolutionTrophyEdges.length, 23);
  for (const edge of evolutionTrophyEdges)
    assert.ok(
      trophyDefinitions.some(
        (t) =>
          t.id === `evolution-${edge.from}-${edge.to}` && t.rarity === "bronze",
      ),
    );
  assert.ok(trophyDefinitions.every((t) => t.image.endsWith(`${t.id}.png`)));
  assert.ok(
    !trophyDefinitions.some((t) =>
      ["Le dernier rempart", "Jusqu’au dernier homme"].includes(t.title),
    ),
  );
  assert.match(
    trophyDefinitions.find((t) => t.id === "evolution-shaman-hamrammr")!
      .description,
    /Hamrammr/,
  );
  const storage = memory(),
    store = new TrophyStore(storage);
  const p = store.read();
  for (const t of trophyDefinitions.filter((t) => t.available && !t.meta))
    p.unlocked[t.id] = new Date().toISOString();
  storage.setItem(trophyStorageKey, JSON.stringify(p));
  store.observe({ runId: "legend-test", counters: {}, claimed: [] });
  assert.ok(store.read().unlocked.legend);
  assert.ok(!store.read().unlocked["coop-end"]);
});
test("séries d’esquive et de parade continuent entre duels et s’arrêtent sur un résultat différent", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "series");
  const hero = s.units.find((u) => u.owner === 1)!,
    foe = s.units.find((u) => u.owner === 0)!;
  const hit = (hit: boolean, parried = false) =>
    E.applyStrike(s, {
      attacker: foe.id,
      defender: hero.id,
      damage: 0,
      hpAfter: hero.hp,
      hit,
      parried,
      blocked: parried,
      critical: false,
    });
  hit(false);
  hit(false);
  hit(false);
  assert.equal(s.trophyJournal!.counters["triple-dodge"], 1);
  hit(true, true);
  assert.equal(hero.trophyCombatSeries!.dodge, 0);
  hit(true, true);
  hit(true, true);
  assert.equal(s.trophyJournal!.counters["triple-parry"], 1);
  hit(true);
  assert.equal(hero.trophyCombatSeries!.parry, 0);
});
test("attribution personnelle : actes de l’autre joueur exclus, événements communs partagés", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "owners");
  E.trophyEvent(s, "kills-sans", 1, 1);
  E.trophyEvent(s, "critical", 1, 2);
  E.trophyEvent(s, "prison-burned");
  const a = E.trophyJournalForOwner(s.trophyJournal!, 1),
    b = E.trophyJournalForOwner(s.trophyJournal!, 2);
  assert.equal(a.counters["kills-sans"], 1);
  assert.equal(a.counters.critical, undefined);
  assert.equal(b.counters["kills-sans"], undefined);
  assert.equal(b.counters.critical, 1);
  assert.equal(a.counters["prison-burned"], 1);
  assert.equal(b.counters["prison-burned"], 1);
});
test("Rodéric au sol ne compte pas comme une mort permanente", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "allied");
  const foe = s.units.find((u) => u.owner === 0)!,
    ally = s.units.find((u) => u.owner === 1)!;
  ally.id = ecorcheurs.chief.id;
  ally.campAlly = true;
  ally.campDowned = true;
  E.applyStrike(s, {
    attacker: foe.id,
    defender: ally.id,
    damage: ally.hp,
    hpAfter: 0,
    hit: true,
    critical: false,
    blocked: false,
  });
  assert.equal(s.trophyJournal!.counters["first-loss"], undefined);
  assert.equal(s.trophyJournal!.counters["ally-fallen"], 1);
});

test("Géraud : sa carrière complète est requise, son identité est conservée", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "career");
  const cell = E.map.find(
    (c) =>
      c.walk && !s.units.some((u) => u.hp > 0 && u.x === c.x && u.y === c.y),
  )!;
  const g = E.makeClassUnit(
    "geraud",
    2,
    2,
    "squire",
    "Géraud",
    cell.x,
    cell.y,
    "male",
    ["man_at_arms", "spearman"],
  );
  s.units.push(g);
  g.level = 10;
  E.promote(s, g, "man_at_arms");
  g.level = 20;
  E.promote(s, g, "guard_knight");
  g.level = 20;
  E.observeStoryTrophies(s);
  assert.equal(s.trophyJournal!.counters["geraud-legend"], 1);
  assert.deepEqual(g.trophyCareer, {
    noviceComplete: true,
    baseComplete: true,
  });
  const unproved = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(unproved, "unproved");
  const h = unproved.units.find((u) => u.owner === 2)!;
  h.id = "geraud";
  E.assignClass(h, "guard_knight");
  h.level = 20;
  E.observeStoryTrophies(unproved);
  assert.equal(unproved.trophyJournal!.counters["geraud-legend"], undefined);
});
test("conditions spéciales du combat reposent sur les véritables probabilités et identités", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "special");
  s.forestChapter = { stage: "battle", votes: {}, completed: [] };
  const a = s.units.find((u) => u.owner === 2)!,
    b = s.units.find((u) => u.owner === 0)!;
  a.id = "geraud";
  a.recruitChoices = ["man_at_arms", "spearman"];
  E.assignClass(a, "squire");
  a.level = 10;
  b.id = "valdren-captain";
  E.assignClass(b, "man_at_arms");
  b.level = 7;
  E.applyStrike(s, {
    attacker: a.id,
    defender: b.id,
    damage: b.hp,
    hpAfter: 0,
    hit: true,
    critical: false,
    blocked: false,
    forecast: { hit: 5 } as any,
  });
  assert.equal(s.trophyJournal!.counters["past-blood"], 1);
  assert.equal(s.trophyJournal!.counters["lucky-hit"], 1);
  assert.equal(s.trophyJournal!.counters.goliath, 1);
  const live = s.units.find((u) => u.owner === 0 && u !== b)!;
  E.applyStrike(s, {
    attacker: a.id,
    defender: live.id,
    damage: 0,
    hpAfter: live.hp,
    hit: false,
    critical: false,
    blocked: false,
    forecast: { hit: 95 } as any,
  });
  assert.equal(s.trophyJournal!.counters["unlucky-miss"], 1);
});
test("mort permanente puis victoire et cinq ennemis par une unité restent distincts", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "losses");
  const a = s.units.find((u) => u.owner === 1)!,
    friend = s.units.find((u) => u.owner === 2)!,
    foe = s.units.find((u) => u.owner === 0)!;
  friend.level = 20;
  E.applyStrike(s, {
    attacker: foe.id,
    defender: friend.id,
    damage: friend.hp,
    hpAfter: 0,
    hit: true,
    critical: false,
    blocked: false,
  });
  assert.equal(s.trophyJournal!.counters["first-loss"], 1);
  assert.equal(s.trophyJournal!.counters["veteran-loss"], 1);
  for (let i = 0; i < 5; i++) {
    const b = E.makeClassUnit(
      `five-${i}`,
      0,
      1,
      "skeleton",
      "Sans-repos",
      10,
      10,
    );
    s.units.push(b);
    E.applyStrike(s, {
      attacker: a.id,
      defender: b.id,
      damage: b.hp,
      hpAfter: 0,
      hit: true,
      critical: false,
      blocked: false,
    });
  }
  assert.equal(s.trophyJournal!.counters["solo-five"], 1);
  s.chapter1 = { started: true, completed: [], complete: true };
  E.observeStoryTrophies(s);
  assert.equal(s.trophyJournal!.counters["costly-victory"], 1);
});
test("récupération : seuls les équipements réellement pris et usés comptent", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "scrap");
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  E.assignClass(a, "nordic_blade");
  a.potions = 0;
  E.upgradeCampaignEquipment(s);
  s.equipmentSalvage = [
    {
      actor: a.id,
      enemy: b.id,
      items: [{ id: "sword", uses: 40 }, { id: "torch" }, { id: "bandages" }],
    },
  ];
  E.confirmCampLoot(s, [0, 1, 2], true);
  assert.equal(s.trophyJournal!.counters.salvage, 1);
  assert.equal(s.trophyJournal!.counters["worn-salvage"], 1);
});
test("anciens fichiers sans journal : empreinte stable, sans dépendre du hasard ou des PV", () => {
  const s = E.createCampaign(["north", "knight"]),
    id = E.legacyTrophyRunId(s);
  s.seed++;
  s.units[0].hp--;
  assert.equal(E.legacyTrophyRunId(s), id);
  s.units.find((u) => u.id === "p1a")!.name = "Autre nom";
  assert.notEqual(E.legacyTrophyRunId(s), id);
});

test("fouille : récompense au vrai fouilleur, même à l’épave de l’autre faction", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "wreck-owner");
  s.phase = "battle";
  s.scene = null;
  const u = s.units.find((u) => u.owner === 1)!,
    site = E.arrivalFootprints.find((f) => f.sector === 2)!;
  u.x = site.x;
  u.y = site.y;
  u.potions = 0;
  s.common = { round: 1, index: 0, queue: [u.id] };
  s.active = 1;
  E.searchWreck(s, u);
  E.observeStoryTrophies(s);
  assert.equal(s.trophyJournal!.owners![1]!.wreck, 1);
  assert.equal(s.trophyJournal!.owners![2]?.wreck, undefined);
  assert.equal(s.trophyJournal!.counters.wreck, 1);
  assert.throws(() => E.searchWreck(s, u));
  assert.equal(s.trophyJournal!.counters.wreck, 1);
});

test("les alliés autonomes ne comptent pas, une invocation contrôlée compte pour son propriétaire", () => {
  const s = E.createCampaign(["north", "knight"]);
  E.beginTrophyJournal(s, "controlled");
  const a = s.units.find((u) => u.owner === 1)!,
    b = s.units.find((u) => u.owner === 0)!;
  a.campAlly = true;
  E.applyStrike(s, {
    attacker: a.id,
    defender: b.id,
    damage: b.hp,
    hpAfter: 0,
    hit: true,
    critical: true,
    blocked: false,
  });
  assert.equal(s.trophyJournal!.counters["kills-sans"], undefined);
  a.campAlly = false;
  a.summonedBy = "caster";
  const foe = s.units.find((u) => u.owner === 0 && u !== b)!;
  E.applyStrike(s, {
    attacker: a.id,
    defender: foe.id,
    damage: foe.hp,
    hpAfter: 0,
    hit: true,
    critical: true,
    blocked: false,
  });
  assert.equal(s.trophyJournal!.owners![1]!["kills-sans"], 1);
  assert.equal(s.trophyJournal!.owners![2]?.["kills-sans"], undefined);
  const enemy = s.units.find((u) => u.owner === 0 && u.hp > 0)!;
  E.applyStrike(s, {
    attacker: enemy.id,
    defender: a.id,
    damage: a.hp,
    hpAfter: 0,
    hit: true,
    critical: false,
    blocked: false,
  });
  assert.equal(s.trophyJournal!.counters["first-loss"], undefined);
});
