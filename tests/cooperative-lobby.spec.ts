import { test, expect, type Page } from "@playwright/test";
import { completeIntroduction, completeDeparture } from "./introduction-flow";
async function status(p: Page) {
  return p.evaluate(async () =>
    (await import(String("/src/main.ts"))).cooperativeSessionStatus(),
  );
}
async function openRoom(a: Page, b: Page, relay = false) {
  await a.goto("/");
  await a.locator('[data-action="coop-menu"]').click();
  await a.locator('[data-action="coop-host"]').click();
  await a.locator("#coop-player-name").fill("Alice");
  await a.locator(".coop-server-settings summary").click();
  await a.locator("#coop-local-only").setChecked(!relay);
  if (relay) {
    await a.locator("#coop-relay").fill("http://127.0.0.1:9000");
  }
  await a.locator('[data-action="coop-new"]').click();
  const code = (await a.locator(".lobby-room strong").innerText()).trim();
  expect(code).toMatch(/^[A-Z]{4}$/);
  await drag(a, 1, "north");
  await expect(a.locator("[data-lobby-next]")).toBeDisabled();
  await a.locator('[data-lobby-rest="1"]').click();
  await expect.poll(async () => (await status(a)).lobby?.choices[0]).toBe(null);

  await b.goto("/");
  await b.locator('[data-action="coop-menu"]').click();
  await b.locator('[data-action="coop-join-menu"]').click();
  await b.locator("#coop-player-name").fill("Basile");
  await b.locator(".coop-server-settings summary").click();
  await b.locator("#coop-local-only").setChecked(!relay);
  if (relay) {
    await b.locator("#coop-relay").fill("http://127.0.0.1:9000");
  }
  await b.locator("#coop-code").fill(code);
  await b.locator('[data-action="coop-join"]').click();
  for (const p of [a, b])
    await expect
      .poll(async () => (await status(p)).lobby?.names[1])
      .toBe("Basile");
  return code;
}
async function drag(p: Page, owner: 1 | 2, faction: "north" | "knight") {
  const target = p.locator(`[data-pawn="${owner}"]`);
  await target.hover();
  await p.mouse.down();
  await expect(target).toHaveClass(/dragging-pawn/);
  const zone = await p
    .locator(`[data-drop-faction="${faction}"]`)
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    });
  await p.mouse.move(zone.x + zone.width / 2, zone.y + zone.height * 0.55, {
    steps: 10,
  });
  await p.mouse.up();
  await expect
    .poll(async () => (await status(p)).lobby?.choices[owner - 1])
    .toBe(faction);
}
async function continueBoth(a: Page, b: Page) {
  await a.locator("[data-lobby-next]").click();
  await b.locator("[data-lobby-next]").click();
  for (const p of [a, b])
    await expect(
      p.getByRole("dialog", { name: "Confirmer les factions" }),
    ).toBeVisible();
  await a.locator("[data-lobby-confirm]").click();
  await b.locator("[data-lobby-confirm]").click();
  for (const p of [a, b])
    await expect(p.locator(".expedition-creator.online-owner")).toBeVisible();
}
test("salon partagé : noms, deux pions, conflit, double accord et écran propre à chacun", async ({
  browser,
}) => {
  const c = await browser.newContext({
      viewport: { width: 1600, height: 1000 },
    }),
    a = await c.newPage(),
    b = await c.newPage();
  try {
    await openRoom(a, b);
    await expect(a.locator("[data-lobby-next]")).toBeDisabled();
    const first = (await a.locator('[data-pawn="1"]').boundingBox())!,
      north = (await a.locator('[data-drop-faction="north"]').boundingBox())!;
    await a.mouse.move(first.x + first.width / 2, first.y + 45);
    await a.mouse.down();
    await a.mouse.move(
      north.x + north.width / 2,
      north.y + north.height * 0.55,
      { steps: 10 },
    );
    await drag(b, 2, "north");
    await expect(a.locator('[data-pawn="1"]')).toHaveClass(/dragging-pawn/);
    await a.mouse.up();
    await expect
      .poll(async () => (await status(a)).lobby?.choices[0])
      .toBe("north");
    for (const p of [a, b]) {
      await expect(p.locator("[data-lobby-next]")).toBeDisabled();
      await expect(p.locator(".lobby-conflict")).toHaveText(
        "Choisissez chacun une équipe différente.",
      );
      await expect(
        p.locator(
          "select[data-pawn-variant],.lobby-readiness,.lobby-help,.eyebrow",
        ),
      ).toHaveCount(0);
      await expect(
        p.locator('.lobby-room [data-action="coop-menu"]'),
      ).toHaveCount(0);
    }
    await drag(b, 2, "knight");
    await expect(a.locator('[data-pawn="2"]')).toHaveClass(/pawn-landing/);
    expect(
      await a
        .locator('[data-pawn="2"] .pawn-model')
        .evaluate((el) => getComputedStyle(el).animationName),
    ).toBe("animal-arrival");

    await Promise.all(
      [a, b].map(async (p) => {
        await expect
          .poll(
            () =>
              p
                .locator(".faction-knight .faction-cheer")
                .evaluate((el) => Number(getComputedStyle(el).opacity)),
            { intervals: [30, 60, 100] },
          )
          .toBeGreaterThan(0.8);
        await expect(p.locator(".pawn-plinth")).toHaveCount(0);
      }),
    );
    await a.screenshot({ path: "artifacts/coop-faction-cheer.png" });

    const own = await a.locator('[data-pawn="1"]').boundingBox(),
      tray = await a.locator("[data-drop-neutral]").boundingBox();
    await a.mouse.move(own!.x + own!.width / 2, own!.y + 45);
    await a.mouse.down();
    await a.mouse.move(tray!.x + tray!.width / 2, tray!.y + 15, { steps: 10 });
    await a.mouse.up();
    await expect
      .poll(async () => (await status(b)).lobby?.choices)
      .toEqual([null, "knight"]);
    await drag(a, 1, "north");
    for (const p of [a, b]) {
      await expect(p.locator("[data-lobby-next]")).toBeEnabled();
      await expect(p.locator(".faction-group-art svg").first()).toHaveAttribute(
        "preserveAspectRatio",
        "xMidYMin slice",
      );
    }
    await a.screenshot({ path: "artifacts/coop-faction-pawns.png" });
    // A readiness packet rebuilds the view but must not replay the cheer.
    await a.locator("[data-lobby-next]").click();
    await expect(a.locator(".faction-confirm-overlay")).toHaveCount(0);
    await expect
      .poll(() =>
        b
          .locator(".faction-north .faction-cheer")
          .evaluate((el) => Number(getComputedStyle(el).opacity)),
      )
      .toBeLessThan(0.01);

    await b.locator("[data-lobby-next]").click();
    for (const p of [a, b])
      await expect(
        p.getByRole("dialog", { name: "Confirmer les factions" }),
      ).toContainText("Alice prendra les Vikings");
    await a.locator("[data-lobby-confirm]").click();
    await expect(a.locator(".expedition-creator")).toHaveCount(0);
    await b.locator("[data-lobby-confirm]").click();
    await expect(a.locator("#hero-name-1")).toBeVisible();
    await expect(a.locator("#hero-name-2")).toHaveCount(0);
    await expect(b.locator("#hero-name-2")).toBeVisible();
    await expect(b.locator("#hero-name-1")).toHaveCount(0);
    await a.screenshot({ path: "artifacts/coop-own-creation.png" });
  } finally {
    await c.close();
  }
});
test("relais Cloudflare : factions inversées, créations indépendantes et démarrage commun", async ({
  browser,
}) => {
  test.setTimeout(180000);
  const ca = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    }),
    cb = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
  await ca.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined }),
  );
  await cb.addInitScript(() =>
    Object.defineProperty(window, "BroadcastChannel", { value: undefined }),
  );
  const a = await ca.newPage(),
    b = await cb.newPage();
  const errors: string[] = [];
  for (const p of [a, b]) p.on("pageerror", (e) => errors.push(e.message));
  try {
    await openRoom(a, b, true);
    // Both players can hold and move their piece for more than a server rate window.
    for (const [page, seat] of [
      [a, 1],
      [b, 2],
    ] as const) {
      await page.locator(`[data-pawn="${seat}"]`).hover();
      await page.mouse.down();
      await expect(page.locator(`[data-pawn="${seat}"]`)).toHaveClass(
        /dragging-pawn/,
      );
    }
    for (let i = 0; i < 60; i++) {
      await Promise.all([
        a.mouse.move(1100 + (i % 20), 400),
        b.mouse.move(300 + (i % 20), 400),
      ]);
      await a.waitForTimeout(200);
    }
    await a.mouse.up();
    await b.mouse.up();
    await expect
      .poll(async () => (await status(a)).lobby?.choices)
      .toEqual(["knight", "north"]);
    for (const page of [a, b]) {
      await expect.poll(async () => (await status(page)).connected).toBe(true);
    }
    await a.locator('[data-lobby-choose="knight"]').click();
    await b.locator('[data-lobby-choose="north"]').click();
    for (const p of [a, b])
      await expect(p.locator("[data-lobby-next]")).toBeEnabled();
    await continueBoth(a, b);
    for (const [p, color] of [
      [a, "green"],
      [b, "orange"],
    ] as const) {
      await p.locator('[data-action="team-colors"]').click();
      await p.locator("#coop-own-color").selectOption(color);
      await p.locator("[data-own-color-confirm]").click();
      await expect
        .poll(
          async () =>
            (await status(p)).lobby?.colors[p === a ? "player1" : "player2"],
        )
        .toBe(color);
    }
    await a.locator("#hero-name-1").fill("élise");
    await expect(a.locator("#hero-name-1")).toHaveValue("Élise");
    await completeIntroduction(a, 0, "knight", "C01", ["gaspard"]);
    await expect(a.locator(".own-creation-wait")).toBeVisible();
    await expect(a.locator(".own-creation-wait h1")).toHaveText(
      "En attente de votre partenaire…",
    );
    expect(
      await a
        .locator(".own-creation-wait")
        .evaluate((el) => getComputedStyle(el).backgroundImage),
    ).toContain("title-tempest");
    await expect(a.locator(".departure-scene")).toHaveCount(0);
    await expect(
      a.locator('.own-creation-wait [data-action="coop-menu"]'),
    ).toHaveCount(0);
    const exit = a.locator('.own-wait-exit [data-action="coop-confirm-leave"]');
    const exitBox = await exit.boundingBox(),
      messageBox = await a.locator(".own-creation-wait>section").boundingBox();
    expect(exitBox!.y - messageBox!.y - messageBox!.height).toBeGreaterThan(80);
    await exit.click();
    await expect(
      a.getByRole("alertdialog", { name: "Quitter la partie" }),
    ).toBeVisible();
    await a
      .getByRole("alertdialog")
      .getByRole("button", { name: "Rester" })
      .click();
    await expect.poll(async () => (await status(a)).connected).toBe(true);

    await expect(b.locator("#hero-name-2")).toBeVisible();
    await b.locator("#hero-name-2").fill("Ragnar");
    await completeIntroduction(b, 1, "north", "V02", ["bryn", "runa"]);
    for (const p of [a, b])
      await expect(p.locator(".departure-scene")).toHaveAttribute(
        "data-departure-page",
        "0",
      );
    await completeDeparture(a, "knight");
    await expect(a.locator(".own-creation-wait")).toBeVisible();
    await expect(a.locator(".own-creation-wait h1")).toHaveText(
      "En attente de votre partenaire…",
    );
    expect(
      await a
        .locator(".own-creation-wait")
        .evaluate((el) => getComputedStyle(el).backgroundImage),
    ).toContain("title-tempest");
    await expect(b.locator(".departure-scene")).toHaveAttribute(
      "data-departure-page",
      "0",
    );
    await completeDeparture(b, "north");

    for (const p of [a, b])
      await expect.poll(async () => !!(await status(p)).snapshot).toBe(true);
    const sa = (await status(a)).snapshot,
      sb = (await status(b)).snapshot;
    expect(sa.playerNames).toEqual(["Alice", "Basile"]);
    expect(sb.playerNames).toEqual(sa.playerNames);
    expect(sa.factions).toEqual(["knight", "north"]);
    expect(sa.teamColors.player1).toBe("green");
    expect(sa.teamColors.player2).toBe("orange");
    expect(
      sa.units
        .filter((u: any) => u.owner !== 0)
        .map((u: any) => [u.id, u.name, u.classId, u.portraitId]),
    ).toEqual(
      sb.units
        .filter((u: any) => u.owner !== 0)
        .map((u: any) => [u.id, u.name, u.classId, u.portraitId]),
    );
    expect(sa.units.find((u: any) => u.id === "p1a").name).toBe("Élise");
    expect(sa.units.find((u: any) => u.id === "p2a").name).toBe("Ragnar");
    expect(errors).toEqual([]);
  } finally {
    await ca.close();
    await cb.close();
  }
});
test("relais : un troisième joueur ne peut pas remplacer les deux joueurs du salon", async ({
  browser,
}) => {
  const ca = await browser.newContext(),
    cb = await browser.newContext(),
    cc = await browser.newContext();
  const a = await ca.newPage(),
    b = await cb.newPage(),
    c = await cc.newPage();
  try {
    const code = await openRoom(a, b, true);
    await c.goto("/");
    await c.locator('[data-action="coop-menu"]').click();
    await c.locator('[data-action="coop-join-menu"]').click();
  await c.locator("#coop-player-name").fill("Troisième");
    await c.locator(".coop-server-settings summary").click();
    await c.locator("#coop-relay").fill("http://127.0.0.1:9000");
    await c.locator("#coop-code").fill(code);
    await c.locator('[data-action="coop-join"]').click();
    await expect(c.locator(".coop-banner")).toContainText("occupé");
    expect((await status(a)).lobby?.names).toEqual(["Alice", "Basile"]);
    expect((await status(b)).connected).toBe(true);
  } finally {
    await ca.close();
    await cb.close();
    await cc.close();
  }
});
