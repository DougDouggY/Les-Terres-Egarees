import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  buildSpriteCatalog,
  profileKey,
  resolveClip,
} from "../src/sprites/catalog";
import { buildCombatSkin } from "../src/sprites/combat-skin-core";
import { resourceRect } from "../src/sprites/geometry";
import { vitalityState } from "../src/ui/vitality-state";
const dir = "src/assets/tactical/",
  read = (p: string) => JSON.parse(readFileSync(dir + p, "utf8"));
const files = readdirSync(dir).sort();
const library = buildSpriteCatalog(
  files.filter((f) => f.endsWith(".sprite.json")).map(read),
);
const replacements = new Map(
  files
    .filter((f) => f.endsWith(".combat.json"))
    .flatMap((f) => read(f).profiles)
    .map((p) => [profileKey(p), p]),
);
test("novices masculins : une identité et une seule source neuve pour la carte et chaque action", () => {
  assert.deepEqual(library.errors, []);
  for (const [cls, slug, equipment] of [
    ["squire", "squire", "training-sword"],
    ["young_viking", "young-viking", "training-axe"],
  ]) {
    const p = library.profiles.find(
      (p) =>
        p.classId === cls && p.gender === "male" && p.equipment === equipment,
    )!;
    const skin = buildCombatSkin(p, replacements.get(profileKey(p)))!.profile;
    const source = `tactical/novice-refresh-${slug}.png`;
    for (const profile of [p, skin])
      for (const action of [
        "idle",
        "move",
        "attack",
        "counter",
        "attack_again",
        "evade",
        "damage",
        "death",
      ]) {
        const c = resolveClip(profile, action)!;
        assert.ok(c, `${cls}:${action}`);
        assert.equal(c.source, source);
        for (let i = 0; i < c.frames.length; i++) {
          const f = resourceRect(c, i)!;
          assert.ok(f);
          assert.ok(f.x > 0 && f.y > 0 && f.width > 30 && f.height > 30);
          assert.ok(Number.isFinite(f.anchorX));
        }
      }
    assert.equal(resolveClip(skin, "move")!.fps, 6);
    assert.equal(
      new Set(
        resolveClip(skin, "move")!.cells!.map((c) => `${c.row}:${c.column}`),
      ).size,
      4,
    );
    assert.equal(resolveClip(skin, "attack")!.impactFrame, 3);
    assert.equal(
      resolveClip(skin, "block"),
      undefined,
      "pas de fausse parade sans bouclier",
    );
  }
});
test("mesures : 24 figures complètes par planche, arme levée non coupée et référence corporelle constante", () => {
  const audits = JSON.parse(
    readFileSync("docs/references/novice-refresh-audit.json", "utf8"),
  );
  const layouts = read("atlas-layout.json");
  for (const a of audits) {
    assert.equal(a.completeFrames, 24);
    assert.equal(a.frames.length, 24);
    assert.ok(a.frames.every((f: any) => !f.edgeContact));
    const png = readFileSync("src/assets/" + a.source),
      l = layouts[a.source];
    assert.equal(png.readUInt32BE(16), l.width);
    assert.equal(png.readUInt32BE(20), l.height);
    for (const f of l.frames) {
      assert.equal(f.bodyHeight, a.referenceHeight);
      assert.ok(f.x + f.width < l.width && f.y + f.height < l.height);
    }
    const raised = l.frames.find((f: any) => f.row === 2 && f.column === 2);
    assert.ok(raised.y > 0 && raised.x > 0);
  }
});
test("vitalité : état visuel borné, sans modifier la quantité de PV", () => {
  assert.equal(vitalityState(24, 24), "healthy");
  assert.equal(vitalityState(12, 24), "wounded");
  assert.equal(vitalityState(6, 24), "critical");
  assert.equal(vitalityState(0, 24), "critical");
  assert.equal(vitalityState(0, 0), "critical");
});
