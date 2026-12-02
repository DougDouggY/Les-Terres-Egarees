import { unlockEditor } from "./editor-navigation";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const recordings = JSON.parse(
  readFileSync(
    new URL("../docs/audio/pixabay-sources.json", import.meta.url),
    "utf8",
  ),
);

test("sons : lecteur exclusif, tous les fichiers, extrait calme et retour à l’accueil", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const Native = window.Audio;
    (window as any).__gameAudio = [];
    (window as any).Audio = function (src?: string) {
      const audio = new Native(src);
      (window as any).__gameAudio.push(audio);
      return audio;
    };
  });
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="audio-trial"]').click();
  await expect(
    page.getByRole("heading", { name: "Essai des sons", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      (window as any).__gameAudio.every((a: HTMLAudioElement) => a.paused),
    ),
  ).toBe(true);
  const buttons = page.locator("[data-audio-track]");
  expect(await buttons.count()).toBe(recordings.length + 2);
  for (const button of await buttons.all()) {
    await button.click();
    await expect
      .poll(() =>
        page
          .locator("audio")
          .evaluate((a) => (a as HTMLAudioElement).readyState),
      )
      .toBeGreaterThanOrEqual(1);
    await expect(page.locator("[data-audio-status]")).toContainText("Durée");
    const duration = await page
      .locator("audio")
      .evaluate((a) => (a as HTMLAudioElement).duration);
    expect(duration).toBeGreaterThan(0);
    expect(
      await page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).volume),
    ).toBeGreaterThan(0);
    const id = await button.getAttribute("data-audio-track");
    if (id === "music-title") {
      expect(duration).toBeGreaterThan(69);
      expect(duration).toBeLessThan(71);
    }
    if (id === "music-title-full") expect(duration).toBeGreaterThan(180);
    await expect(page.locator("audio")).toHaveCount(1);
  }
  await page.locator('[data-audio-track="music-title"]').click();
  await expect
    .poll(() =>
      page.locator("audio").evaluate((a) => (a as HTMLAudioElement).paused),
    )
    .toBe(false);
  await page.locator("[data-audio-stop]").click();
  expect(
    await page.locator("audio").evaluate((a) => (a as HTMLAudioElement).paused),
  ).toBe(true);
  expect(
    await page
      .locator("audio")
      .evaluate((a) => (a as HTMLAudioElement).currentTime),
  ).toBe(0);
  await page.locator("[data-audio-replay]").click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((a) => (a as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0);
  await page.locator("[data-audio-loop]").check();
  expect(
    await page.locator("audio").evaluate((a) => (a as HTMLAudioElement).loop),
  ).toBe(true);
  await page.evaluate(
    () => ((window as any).__previewAudio = document.querySelector("audio")),
  );
  await page.locator("[data-audio-back]").click();
  await expect(page.locator(".editor-screen")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__previewAudio.paused)).toBe(
    true,
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).__gameAudio.some((a: HTMLAudioElement) => !a.paused),
      ),
    )
    .toBe(true);
  expect(errors).toEqual([]);
});

test("invocation : créature émergeant du sol, sans effet de soins ni changement de règles", async ({
  page,
}) => {
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="spell-trial"]').click();
  await page.locator('[data-spell="summon"]').click();
  await expect(page.locator('[data-spell="summon"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("[data-spell-result]")).toContainText(
    "Créature invoquée · 10 PV",
  );
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/lte-summon-rising.png" });
  await page.waitForTimeout(1150);
  await page.screenshot({ path: "/tmp/lte-summon-standing.png" });
  await expect(page.locator("[data-spell-result]")).toContainText(
    "Créature invoquée · 10 PV",
  );
});

test("invocation sur carte : un seul squelette, émergence et PV conservés", async ({
  page,
}) => {
  await page.goto("/");
  const target = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const { createSandbox } = await import(String("/src/game/sandbox.ts"));
    const M = await import(String("/src/main.ts"));
    E.activateMap("prologue");
    const s = createSandbox(3814);
    const origin = E.map
      .filter(
        (c: any) =>
          c.walk &&
          !c.opaque &&
          E.map.filter((n: any) => n.walk && E.distance(c, n) === 1).length >=
            3,
      )
      .sort(
        (a: any, b: any) =>
          E.distance(a, { x: 10, y: 10 }) - E.distance(b, { x: 10, y: 10 }),
      )[0];
    const far = E.map
      .filter((c: any) => c.walk)
      .sort(
        (a: any, b: any) => E.distance(b, origin) - E.distance(a, origin),
      )[0];
    const caster = E.makeClassUnit(
      "summoner",
      1,
      1,
      "necromancer",
      "Invocateur",
      origin.x,
      origin.y,
    );
    const enemy = E.makeClassUnit(
      "dummy",
      0,
      1,
      "skeleton",
      "Cible",
      far.x,
      far.y,
    );
    enemy.initiative = 1;
    s.units = [caster, enemy];
    s.mapId = "prologue";
    s.mapRevision = E.MAP_REVISION;
    s.common = { round: 1, index: 0, queue: [caster.id, enemy.id] };
    E.visibility(s);
    const cell = E.summonCells(s, caster)[0];
    M.applyCooperativeSnapshot(s, 1);
    return {
      x: cell.x,
      y: cell.y,
      dx: cell.x - caster.x,
      dy: cell.y - caster.y,
    };
  });
  await page.locator('[data-action="focus-summoner"]').first().click();
  await page.locator('[data-action="close-unit"]').click();
  const canvas = page.locator("#map"),
    box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await page.locator('[data-action="skill-summon"]').click();
  const tile = box.width / Number(await canvas.getAttribute("data-view-cols"));
  await canvas.click({
    position: {
      x: box.width / 2 + target.dx * tile,
      y: box.height / 2 + target.dy * tile,
    },
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/lte-map-summoning.png" });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const M = await import(String("/src/main.ts"));
        return M.cooperativeSessionStatus().snapshot.common.index;
      }),
    )
    .toBe(1);
  const summoned = await page.evaluate(async () => {
    const M = await import(String("/src/main.ts"));
    return M.cooperativeSessionStatus().snapshot.units.filter(
      (u: any) => u.summonedBy === "summoner",
    );
  });
  expect(summoned).toHaveLength(1);
  expect(summoned[0].hp).toBe(10);
  expect([summoned[0].x, summoned[0].y]).toEqual([target.x, target.y]);
});

test("mixage : fond discret, effets adoucis et réglage de volume appliqué au contexte", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("lte-volume-music", "0.8");
    const Native = window.Audio;
    (window as any).__mixAudio = [];
    (window as any).Audio = function (src?: string) {
      const a = new Native(src);
      (window as any).__mixAudio.push(a);
      return a;
    };
  });
  await page.goto("/");
  await page.evaluate(async () => {
    const { GameAudio } = await import(String("/src/audio.ts"));
    (window as any).__mix = new GameAudio();
    (window as any).__mix.setScene("battle");
  });
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  const volume = () =>
    page.evaluate(() => {
      const list = (window as any).__mixAudio as HTMLAudioElement[];
      return list.filter((a) => a.src.includes("music-battle.ogg")).at(-1)
        ?.volume;
    });
  await expect.poll(volume).toBeCloseTo(0.32, 5);
  await page.evaluate(() => (window as any).__mix.configure(true, 0.5, 0.65));
  await expect.poll(volume).toBeCloseTo(0.2, 5);
  await page.evaluate(() => {
    (window as any).__mix.play("step", 0.48);
    (window as any).__mix.play("sword", 0.8);
  });
  const levels = await page.evaluate(() => {
    const list = (window as any).__mixAudio as HTMLAudioElement[];
    return {
      step: list.filter((a) => a.src.includes("/step.ogg")).at(-1)!.volume,
      sword: list.filter((a) => a.src.includes("/sword.ogg")).at(-1)!.volume,
    };
  });
  expect(levels.step).toBeCloseTo(0.65 * 0.48 * 0.4, 5);
  expect(levels.sword).toBeLessThan(0.65 * 0.8);
});
