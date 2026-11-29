import { test, expect } from "@playwright/test";

test("préparation : aucun personnage ni faux brouillard avant le terrain", async ({
  page,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(
    "**/assets/kingdom-camp/compact-buildings.png",
    async (route) => {
      await gate;
      await route.continue();
    },
  );
  await page.goto("/");
  try {
    await page
      .getByRole("button", {
        name: "Bataille du chapitre 2 · essai",
        exact: true,
      })
      .click();
    await expect(page.getByRole("status")).toContainText("Préparation du camp");
    await expect(page.locator("#story-map,#map,.chapter-portrait")).toHaveCount(
      0,
    );
  } finally {
    release();
  }
  await expect(
    page.locator('[data-story-scene="c2-camp-arrival"]'),
  ).toHaveCount(1);
});

test("distance lancier–pillard : le rendu officiel conserve les deux combattants au contact", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts")),
      M = await import(String("/src/ui/combat-v2.ts"));
    const output = [];
    for (const gender of ["male", "female"])
      for (const reverse of [false, true]) {
        const spear = E.makeClassUnit(
            "spear",
            1,
            1,
            "spearman",
            "Lancier",
            0,
            0,
            gender,
          ),
          raider = E.makeClassUnit(
            "raider",
            0,
            1,
            "raider",
            "Pillard",
            1,
            0,
            gender,
          );
        const a = reverse ? raider : spear,
          b = reverse ? spear : raider;
        const strikes = [
          {
            attacker: a.id,
            defender: b.id,
            damage: 3,
            hpAfter: b.hp - 3,
            hit: true,
            blocked: false,
          },
          {
            attacker: b.id,
            defender: a.id,
            damage: 3,
            hpAfter: a.hp - 3,
            hit: true,
            blocked: false,
            counter: true,
          },
        ];
        const scene = new M.CombatSceneV2([spear, raider], strikes);
        await scene.prepare();
        const canvas = document.createElement("canvas");
        canvas.width = 960;
        canvas.height = 600;
        document.body.append(canvas);
        const block = scene.timeline.blocks[0];
        scene.draw(
          canvas.getContext("2d")!,
          block.start + block.approachExtra + block.actionDuration * 0.6,
        );
        const gap = Number(canvas.dataset.contactGap);
        const reply = scene.timeline.blocks[1];
        scene.draw(canvas.getContext("2d")!, reply.beats[0].at);
        const replyGap = Number(canvas.dataset.contactGap);
        scene.draw(
          canvas.getContext("2d")!,
          reply.start +
            reply.approachExtra +
            (reply.actionDuration - reply.approachExtra) * 0.98,
        );
        const recoveredGap = Number(canvas.dataset.contactGap);
        output.push({ gender, reverse, gap, replyGap, recoveredGap });
      }
    return output;
  });
  for (const r of result) {
    expect(r.gap).toBeGreaterThan(45);
    expect(r.gap).toBeLessThan(250);
    expect(Math.abs(r.recoveredGap - r.gap)).toBeLessThan(1);
    if (!r.reverse) expect(r.replyGap).toBeLessThan(r.gap - 20);
    else expect(Math.abs(r.replyGap - r.gap)).toBeLessThan(1);
  }
  for (const gender of ["male", "female"]) {
    const pair = result.filter((r) => r.gender === gender);
    expect(pair[0].gap).toBeGreaterThan(pair[1].gap);
  }
});

test("initiative : mêmes dimensions dans une partie normale et dans l’essai du camp", async ({
  page,
}) => {
  await page.goto("/");
  const dimensions = [];
  for (const camp of [false, true]) {
    await page.evaluate(async (camp) => {
      const E = await import(String("/src/engine.ts")),
        R = await import(String("/src/game/chapter-two-review.ts"));
      let s;
      if (camp) {
        s = R.createChapterTwoReview("travelers");
        for (
          let i = 0;
          i < 400 && s.chapter2?.stage !== "awaiting-battle";
          i++
        ) {
          if (s.chapter1?.pending) E.advanceChapterLine(s);
          else E.beginChapterTwo(s);
        }
        E.beginCampBattle(s);
        while (s.chapter1?.pending) E.advanceChapterLine(s);
      } else {
        s = E.createCampaign(["north", "knight"]);
        s.scene = null;
        delete s.chapter1;
        s.phase = "battle";
      }
      s.common = {
        round: 1,
        index: 0,
        queue: [
          "p1a",
          ...E.initiativeOrder(s.units).filter((id: string) => id !== "p1a"),
        ],
      };
      s.initiativeVersion = 2;
      E.visibility(s);
      localStorage.setItem("lte-save", E.encode(s));
    }, camp);
    await page
      .getByRole("button", { name: "Charger une partie", exact: true })
      .click();
    await page.locator('[data-slot-legacy="lte-save"]').click();
    await expect(page.locator(".initiative-entry.current")).toBeVisible();
    dimensions.push(
      await page.locator(".initiative-strip").evaluate((el) => ({
        bar: getComputedStyle(el).height,
        entry: getComputedStyle(el.querySelector(".initiative-entry")!).width,
        canvas: getComputedStyle(el.querySelector("canvas")!).width,
      })),
    );
    await page.goto("/");
  }
  expect(dimensions[1]).toEqual(dimensions[0]);
});

test("Rodéric au sol : dialogue, retrait de l’initiative et reprise sauvegardée", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts")),
      R = await import(String("/src/game/chapter-two-review.ts"));
    const s = R.createChapterTwoReview("travelers");
    for (let i = 0; i < 400 && s.chapter2?.stage !== "awaiting-battle"; i++) {
      if (s.chapter1?.pending) E.advanceChapterLine(s);
      else E.beginChapterTwo(s);
    }
    E.beginCampBattle(s);
    while (s.chapter1?.pending) E.advanceChapterLine(s);
    const chief = s.units.find((u: any) => u.id === "c2-flayer-0")!,
      enemy = s.units.find((u: any) => u.owner === 0)!;
    chief.x = 8;
    chief.y = 18;
    enemy.x = 8;
    enemy.y = 17;
    E.applyStrike(s, {
      attacker: enemy.id,
      defender: chief.id,
      hpAfter: 0,
      damage: chief.hp,
      hit: true,
      critical: false,
      blocked: false,
    });
    s.common = {
      round: 1,
      index: 0,
      queue: [
        enemy.id,
        "p1a",
        ...s.common.queue.filter(
          (id: string) => id !== enemy.id && id !== "p1a",
        ),
      ],
    };
    E.campDownedEncounter(s);
    s.encounterContinuation = { actorId: enemy.id };
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
  });
  await page
    .getByRole("button", { name: "Charger une partie", exact: true })
    .click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator('[data-story-scene="c2-camp"]')).toHaveCount(1);
  await expect
    .poll(async () => {
      await page.clock.runFor(200);
      return page.locator("#chapter-overlay").getAttribute("data-ready");
    })
    .toBe("true");
  await page.clock.runFor(5000);
  await expect(page.locator(".chapter-dialogue")).toContainText("Rodéric !");
  await expect(page.locator("#story-map")).toHaveAttribute(
    "data-downed-units",
    "c2-flayer-0",
  );
  await page.screenshot({ path: "/tmp/roderic-incapacitated.png" });
  for (
    let n = 0;
    n < 10 && (await page.locator("[data-story-next]").count());
    n++
  ) {
    await page.clock.runFor(6000);
    await page.locator("[data-story-next]").click();
  }
  await page.clock.runFor(100);
  await expect(page.locator("#map")).toHaveAttribute(
    "data-downed-units",
    "c2-flayer-0",
  );
  await expect(page.locator('[data-initiative="c2-flayer-0"]')).toHaveCount(0);
  await expect(page.locator(".initiative-entry.current")).toHaveAttribute(
    "data-action",
    "focus-p1a",
  );
});

test("pillage sans objet : dialogue terminé, aucun menu vide et activation consommée", async ({
  page,
}) => {
  await page.goto("/");
  const building = await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const R = await import(String("/src/game/chapter-two-review.ts"));
    const T = await import(String("/src/data/kingdom-camp-military.ts"));
    const s = R.createChapterTwoReview("travelers");
    for (let i = 0; i < 400 && s.chapter2?.stage !== "awaiting-battle"; i++) {
      if (s.chapter1?.pending) E.advanceChapterLine(s);
      else E.beginChapterTwo(s);
    }
    E.beginCampBattle(s);
    while (s.chapter1?.pending) E.advanceChapterLine(s);
    const b = T.militaryCamp().buildings.find(
      (b: any) => b.id === "provisions",
    )!;
    const u = s.units.find((u: any) => u.owner === 1 && u.leader)!;
    u.x = b.entry.x;
    u.y = b.entry.y + 1;
    s.active = 1;
    s.common.index = s.common.queue.indexOf(u.id);
    E.requestPillage(s, u);
    while (s.chapter1?.pending) E.advanceChapterLine(s);
    E.visibility(s);
    localStorage.setItem("lte-save", E.encode(s));
    return { id: b.id, actor: u.id };
  });
  await page
    .getByRole("button", { name: "Charger une partie", exact: true })
    .click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator("#map")).toHaveAttribute(
    "data-camp-burned",
    new RegExp(building.id),
  );
  await expect(page.locator("[data-camp-loot]")).toHaveCount(0);
  await expect(page.locator(".initiative-entry.current")).not.toHaveAttribute(
    "data-initiative",
    building.actor,
  );
});
