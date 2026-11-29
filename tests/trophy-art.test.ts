import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import illustrations from "../src/assets/trophies/illustrations.json";
import { trophyDefinitions } from "../src/data/trophies";
test("les 84 trophées ont une illustration distincte et une source PNG transparente", () => {
  const keys = Object.keys(illustrations.icons);
  assert.equal(keys.length, trophyDefinitions.length);
  const addresses = new Set<string>();
  for (const t of trophyDefinitions) {
    const cell = (
      illustrations.icons as Record<
        string,
        { atlas: string; row: number; column: number }
      >
    )[t.id];
    assert.ok(cell, t.id);
    const a = (
      illustrations.atlases as Record<
        string,
        { file: string; rows: number; columns: number }
      >
    )[cell.atlas];
    assert.ok(
      cell.row >= 0 &&
        cell.row < a.rows &&
        cell.column >= 0 &&
        cell.column < a.columns,
    );
    addresses.add(`${cell.atlas}:${cell.row}:${cell.column}`);
  }
  assert.equal(addresses.size, 84);
  for (const a of Object.values(illustrations.atlases)) {
    const png = readFileSync(`src/assets/trophies/${a.file}`);
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.equal(png[25], 6);
    assert.ok(png.readUInt32BE(16) >= 1024);
  }
});
test("les trois séries de factions progressent dans des régions différentes de la même planche", () => {
  for (const [row, faction] of ["sans", "kingdom", "ecorcheurs"].entries())
    for (const [column, n] of [10, 100, 500, 1000].entries()) {
      const c = (
        illustrations.icons as Record<
          string,
          { atlas: string; row: number; column: number }
        >
      )[`kills-${faction}-${n}`];
      assert.deepEqual(c, { atlas: "factions", column, row });
    }
});
