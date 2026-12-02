import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
test("audio : enregistrements locaux, provenance Pixabay et empreintes conservées", async () => {
  const sources = JSON.parse(
    await readFile("docs/audio/pixabay-sources.json", "utf8"),
  );
  assert.ok(sources.length >= 12);
  assert.equal(new Set(sources.map((x: any) => x.key)).size, sources.length);
  for (const entry of sources) {
    assert.equal(new URL(entry.source).hostname, "pixabay.com");
    assert.equal(new URL(entry.download).hostname, "cdn.pixabay.com");
    assert.ok(entry.author && entry.title && entry.license);
    const audio = await readFile("public/" + entry.file);
    assert.equal(audio.subarray(0, 4).toString(), "OggS");
    assert.equal(
      createHash("sha256").update(audio).digest("hex"),
      entry.sha256,
    );
  }
  for (const key of [
    "music-title",
    "music-story",
    "music-explore",
    "music-battle",
    "shield",
    "arrow",
    "heal",
  ])
    assert.ok(sources.some((x: any) => x.key === key));
});

test("audio : signaux d’interface originaux traçables et décodables", async () => {
  const signals = JSON.parse(
    await readFile("docs/audio/interface-sources.json", "utf8"),
  );
  assert.deepEqual(
    signals.map((s: any) => s.key),
    ["stat-gain", "xp-fill"],
  );
  for (const entry of signals) {
    const bytes = await readFile("public/" + entry.file);
    assert.equal(bytes.subarray(0, 4).toString(), "OggS");
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      entry.sha256,
    );
    assert.match(entry.license, /originale/);
  }
});
