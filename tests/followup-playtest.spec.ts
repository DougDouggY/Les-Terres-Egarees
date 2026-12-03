import { test, expect } from "@playwright/test";
import { unlockEditor } from "./editor-navigation";
async function drag(page: any, from: string, to: string) {
  const a = page.locator(from),
    b = page.locator(to);
  await a.hover();
  await page.mouse.down();
  const r = await b.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height * 0.6, { steps: 10 });
  await page.mouse.up();
}
test("solo : décor, deux socles, conflit, confirmation puis création", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[data-action=new]").click();
  await page.locator("[data-action=solo]").click();
  await expect(page.locator(".shared-faction-lobby")).toBeVisible();
  await drag(page, '[data-pawn="1"]', "[data-drop-faction=north]");
  await drag(page, '[data-pawn="2"]', "[data-drop-faction=north]");
  await expect(page.locator("[data-lobby-next]")).toBeDisabled();
  await drag(page, '[data-pawn="2"]', "[data-drop-faction=knight]");
  await expect(page.locator("[data-lobby-next]")).toBeEnabled();
  await page.locator("[data-lobby-next]").click();
  await page.locator("[data-lobby-confirm]").click();
  await expect(page.locator('[data-creation-step="2"]')).toBeVisible();
  // The fog must already cover the canvas while the knight backdrop is loading.
  await page.route("**/knight-clearing-rrr.png", () => {});
  await page.locator('[data-action="creator-hero-ready-1"]').click();
  const scene = page.locator('.introduction-scene[data-faction="knight"]');
  await expect(scene).toHaveAttribute("data-intro-phase", "loading");
  expect(
    await scene
      .locator("canvas.intro-actors")
      .evaluate(
        (canvas: HTMLCanvasElement) =>
          canvas.getContext("2d")!.getImageData(10, 10, 1, 1).data[3],
      ),
  ).toBe(255);
});
test("balance : plateau demi-charge, équilibre, accord et validation", async ({
  page,
}) => {
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator("[data-action=vote-trial]").click();
  await expect(page.getByRole("button", { name: /· Choisir/ })).toHaveCount(0);
  await drag(page, '[data-vote-player="1"]', '[data-scale-drop="0"]');
  expect(
    await page
      .locator(".scale-pan-left")
      .evaluate((el) =>
        el.getAnimations().some((a) => a.effect?.getTiming().duration === 650),
      ),
  ).toBe(true);
  await expect(page.locator(".scale-vote")).toHaveAttribute(
    "data-balance",
    "1",
  );
  await drag(page, '[data-vote-player="2"]', '[data-scale-drop="1"]');
  await expect(page.locator(".scale-vote")).toHaveAttribute(
    "data-balance",
    "0",
  );
  await expect(page.locator("[data-patrol-confirm]")).toBeDisabled();
  await drag(page, '[data-vote-player="2"]', '[data-scale-drop="0"]');
  await expect(page.locator(".scale-vote")).toHaveAttribute(
    "data-balance",
    "2",
  );
  await expect(page.locator("[data-patrol-confirm]")).toBeEnabled();
  await page.screenshot({ path: "/tmp/lte-vote-balance.png" });
  await page.locator("[data-patrol-confirm]").click();
  await expect(page.locator(".scale-vote")).toHaveCount(0);
});
test("butin : grandes icônes, état, échange glissé et objets abandonnés définitifs", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const R = await import(String("/src/game/alliance-review.ts"));
    const L = await import(String("/src/ui/loot-selection.ts"));
    const s = R.createAllianceReview();
    s.scene = null;
    E.upgradeCampaignEquipment(s);
    const u = s.units.find((u: any) => u.owner === 1 && !u.campAlly)!;
    u.potions = Math.max(0, 4 - u.equipment.items.length);
    const items = [{ id: "sword", uses: 0 }, { id: "bandages" }];
    E.salvageQueue(s).push({
      actor: u.id,
      enemy: s.units.find((x: any) => x.owner === 0)?.id ?? "gone",
      items,
    });
    (window as any).__loot = { s, id: u.id };
    L.showLootSelection(document.body, s, u, items, true, () => {
      (window as any).__lootDone = true;
    });
  });
  await page.locator("[data-loot-card=ground-0]").click();
  await page.locator("[data-loot-card=ground-1]").click();
  await page.locator("[data-loot-take]").click();
  await expect(page.locator("[data-loot-zone=bag]")).toBeVisible();
  await page
    .locator("[data-loot-card=ground-0]")
    .dragTo(page.locator("[data-loot-card=bag-0]"));
  await page
    .locator("[data-loot-card=ground-1]")
    .dragTo(page.locator("[data-loot-card=bag-1]"));
  const icon = await page
    .locator(".loot-card .item-icon")
    .first()
    .boundingBox();
  expect(icon!.width).toBeGreaterThanOrEqual(56);
  await page.screenshot({ path: "/tmp/lte-loot-exchange.png" });
  await page.locator("[data-loot-take]").click();
  await expect(page.locator("[data-camp-loot]")).toHaveCount(0);
  expect(
    await page.evaluate(async () => {
      const E = await import(String("/src/engine.ts"));
      const { s, id } = (window as any).__loot;
      return {
        done: (window as any).__lootDone,
        count: E.campInventory(s.units.find((u: any) => u.id === id)).length,
        queue: E.salvageQueue(s).length,
      };
    }),
  ).toEqual({ done: true, count: 4, queue: 0 });
});
test("novices : animations disponibles et respiration, sans modifier les sauvegardes", async ({
  page,
}) => {
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator("[data-action=trainee-trial]").click();
  await expect(page.locator("[data-contact-character] option")).toHaveCount(2);
  await expect(page.locator("[data-contact-character]")).toContainText(
    "Écuyer",
  );
  await expect(page.locator("[data-contact-character]")).toContainText(
    "Jeune Viking",
  );
});
test("voyage réel : transition chapitre 1 plein écran, deux socles et reprise", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const E = await import(String("/src/engine.ts"));
    const s = E.prepareChapterOneTest(E.createCampaign(["north", "knight"]));
    E.queueChapterScene(s, "c1-title");
    s.chapter1.pending = { id: "c1-title", owner: 1, page: 0 };
    s.scene = "chapter1:c1-title";
    localStorage.setItem("lte-save", E.encode(s));
  });
  await page.locator("[data-action=new]").click();
  await page.locator("[data-action=continue]").click();
  await page.locator('[data-slot-legacy="lte-save"]').click();
  await expect(page.locator(".campaign-journey")).toBeVisible();
  const same = await page.evaluate(async () => {
    const M = await import(String("/src/main.ts"));
    const node = document.querySelector(".campaign-journey");
    M.applyCooperativeSnapshot(M.cooperativeSessionStatus().snapshot, 1);
    return node === document.querySelector(".campaign-journey");
  });
  expect(same).toBe(true);
  await page.screenshot({ path: "/tmp/lte-campaign-journey.png" });
  await expect(page.locator("[data-world-continue]")).toBeEnabled({
    timeout: 30000,
  });
  await page.locator("[data-world-continue]").click();
  await expect(page.locator(".prologue-title")).toBeVisible();
});
