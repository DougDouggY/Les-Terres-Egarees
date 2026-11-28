import { test, expect } from "@playwright/test";
for (const mobile of [false, true])
  test(`camp jouable : sortie, pillage et torche ${mobile ? "mobile" : "ordinateur"}`, async ({
    page,
  }) => {
    await page.setViewportSize(
      mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    );
    await page.routeWebSocket(/.*/, () => {});
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.clock.install();
    await page.goto("/");
    await page
      .getByRole("button", {
        name: "Bataille du chapitre 2 · essai",
        exact: true,
      })
      .click();
    await expect(
      page.locator('[data-story-scene="c2-camp-arrival"]'),
    ).toHaveCount(1);
    await expect
      .poll(async () => {
        await page.clock.runFor(200);
        return page.locator("#chapter-overlay").getAttribute("data-ready");
      })
      .toBe("true");
    await page.clock.runFor(2500);
    await expect(page.locator(".chapter-dialogue")).toContainText(
      "Voilà le camp",
    );
    const next = page.locator("[data-story-next]");
    for (let i = 0; i < 3; i++) {
      await page.clock.runFor(5000);
      await next.click();
    }
    await page.clock.runFor(50);
    await expect(page.locator("#chapter-overlay")).toHaveAttribute(
      "data-camp-stage",
      "c2-camp-pan",
    );
    await expect
      .poll(async () => {
        await page.clock.runFor(100);
        return page.locator("#chapter-overlay").getAttribute("data-ready");
      })
      .toBe("true");
    await page.clock.runFor(1400);
    await expect(
      page.locator('[data-story-scene="c2-camp-officer"]'),
    ).toHaveCount(1);
    await expect
      .poll(async () => {
        await page.clock.runFor(150);
        return page.locator("#chapter-overlay").getAttribute("data-ready");
      })
      .toBe("true");
    await page.clock.runFor(2200);
    await expect(page.locator(".chapter-dialogue")).toContainText("Bouge-toi");
    if (mobile)
      expect(
        Number(await page.locator("#story-map").getAttribute("data-view-rows")),
      ).toBeLessThan(20);
    await expect(page.locator('img[src*="B01.png"]')).toHaveCount(1);
    await page.screenshot({
      path: `/tmp/camp-intro-officer-${mobile ? "mobile" : "desktop"}.png`,
    });
    await next.click();
    await page.clock.runFor(5000);
    await expect(page.locator(".chapter-dialogue")).toContainText(
      "enfile mon armure",
    );
    await expect(page.locator('img[src*="B02.png"]')).toHaveCount(0);
    await expect(page.locator("#story-map")).toHaveAttribute(
      "data-story-positions",
      /"x":14,"y":4/,
    );
    await next.click();
    await page.clock.runFor(100);
    await expect(page.locator("#chapter-overlay")).toHaveAttribute(
      "data-camp-stage",
      "c2-camp-return",
    );
    await expect(page.locator(".chapter-dialogue")).toBeHidden();
    await expect
      .poll(async () => {
        await page.clock.runFor(100);
        return page.locator("#chapter-overlay").getAttribute("data-ready");
      })
      .toBe("true");
    await page.clock.runFor(2600);
    await expect(page.locator("#map")).toHaveAttribute(
      "data-map-id",
      "camp-battle",
    );
    await page.screenshot({
      path: `/tmp/camp-intro-return-${mobile ? "mobile" : "desktop"}.png`,
    });
    // Import a stable in-progress visit through the normal save loader; no app debug hook.
    await page.goto("/");
    await page.evaluate(async () => {
      const E = await import(String("/src/engine.ts"));
      const R = await import(String("/src/game/chapter-two-review.ts"));
      const s = R.createChapterTwoReview("travelers");
      for (let i = 0; i < 400 && s.chapter2?.stage !== "awaiting-battle"; i++) {
        if (s.chapter1?.pending) E.advanceChapterLine(s);
        else E.beginChapterTwo(s);
      }
      E.beginCampBattle(s);
      while (s.chapter1?.pending) E.advanceChapterLine(s);
      const u = s.units.find((u: any) => u.owner === 1 && u.leader)!;
      u.x = 15;
      u.y = 12;
      s.active = 1;
      s.common.index = s.common.queue.indexOf(u.id);
      E.visibility(s);
      E.requestPillage(s, u);
      while (s.chapter1?.pending) E.advanceChapterLine(s);
      localStorage.setItem("lte-save", E.encode(s));
    });
    await page
      .getByRole("button", { name: "Charger une partie", exact: true })
      .click();
    await page.locator('[data-slot-legacy="lte-save"]').click();
    const loot = page.getByRole("dialog", { name: "Butin du camp" });
    await expect(loot).toContainText("place(s) libre(s)");
    await expect(loot.locator("input[type=checkbox]")).toHaveCount(6);
    await loot.locator('input[value="5"]').check();
    await loot
      .getByRole("button", { name: "Confirmer le pillage", exact: true })
      .click();
    await page.clock.runFor(100);
    await expect(loot).toHaveCount(0);
    await expect(page.locator("#map")).toHaveAttribute(
      "data-map-id",
      "camp-battle",
    );
    await expect(page.locator("#map")).toHaveAttribute(
      "data-camp-burned",
      /stores/,
    );
    await expect
      .poll(async () => {
        await page.clock.runFor(150);
        return page.locator("#map").getAttribute("data-terrain-ready");
      })
      .toBe("true");
    await page.screenshot({
      path: `/tmp/camp-battle-play-${mobile ? "mobile" : "desktop"}.png`,
    });
    expect(errors).toEqual([]);
  });

test("Écorcheur : activation automatique sans commande manuelle ni récompense bloquante", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const allyId = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts")),
      R = await import(String("/src/game/chapter-two-review.ts"));
    const s = R.createChapterTwoReview("travelers");
    for (let i = 0; i < 400 && s.chapter2?.stage !== "awaiting-battle"; i++) {
      if (s.chapter1?.pending) E.advanceChapterLine(s);
      else E.beginChapterTwo(s);
    }
    E.beginCampBattle(s);
    while (s.chapter1?.pending) E.advanceChapterLine(s);
    const ally = s.units.find((u: any) => u.campAlly)!,
      human = s.units.find((u: any) => u.id === "p1a")!;
    s.common.queue = [
      ally.id,
      human.id,
      ...E.initiativeOrder(s.units).filter(
        (id: string) => id !== ally.id && id !== human.id,
      ),
    ];
    s.common.index = 0;
    s.active = 1;
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
    return ally.id;
  });
  await page
    .getByRole("button", { name: "Charger une partie", exact: true })
    .click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator(".initiative-entry.current")).toHaveAttribute(
    "data-action",
    `focus-${allyId}`,
  );
  await expect(page.locator("#unit-actions")).toHaveCount(0);
  await page.clock.runFor(4000);
  await expect(page.locator(".initiative-entry.current")).toHaveAttribute(
    "data-action",
    "focus-p1a",
  );
  await expect(page.locator(".rewards")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: /brume.*test|Rétablir la brume/ }),
  ).toHaveCount(0);
});
