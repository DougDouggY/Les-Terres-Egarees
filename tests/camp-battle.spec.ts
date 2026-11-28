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
    await expect(page.locator('[data-story-scene="c2-camp"]')).toHaveCount(1);
    await page.clock.fastForward(5000);
    await expect(page.locator(".chapter-dialogue")).toContainText("Bouge-toi");
    await expect
      .poll(async () => {
        await page.clock.runFor(150);
        return page.locator("#story-map").getAttribute("data-terrain-ready");
      })
      .toBe("true");
    await page.screenshot({
      path: `/tmp/camp-battle-intro-${mobile ? "mobile" : "desktop"}.png`,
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
