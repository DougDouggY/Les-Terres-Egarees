import type { Unit } from "../src/game/types";
import { test, expect } from "@playwright/test";
test("fin du chapitre 2 : pions sur la carte, validations communes, étendards, nom et départ séparé", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator(".test-hub > summary").click();
  await page.locator('[data-action="alliance-review"]').click();
  await expect(
    page.getByRole("heading", { name: "Les prisonniers libérés", exact: true }),
  ).toBeVisible();
  await expect(page.locator("[data-recruit]")).toHaveCount(8);
  await page
    .locator('[data-owner="1"]')
    .dragTo(page.locator('[data-recruit="c2-recruit-0"]'));
  await expect(page.locator(".assigned-pawn")).toHaveCount(1);
  await page.locator('[data-recruit="c2-recruit-1"]').click();
  await page.locator('[data-ready="1"]').click();
  await expect(
    page.getByRole("heading", { name: "Les prisonniers libérés", exact: true }),
  ).toBeVisible();
  await page.locator('[data-owner="2"]').click();
  await page.locator('[data-recruit="c2-recruit-2"]').click();
  await page.locator('[data-recruit="c2-recruit-3"]').click();
  // The second player's changes invalidated the first confirmation.
  await page.locator('[data-ready="1"]').click();
  await page.locator('[data-ready="2"]').click();
  await expect(page.locator(".resistance-standard")).toHaveCount(4);
  await expect(page.locator(".assigned-pawn")).toHaveCount(4);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "/tmp/lte-postlude-standards.png" });
  await page.locator('[data-advance="1"]').click();
  await page.locator('[data-advance="2"]').click();
  await page.locator("[data-alliance-name]").fill("Les Veilleurs");
  await page.locator("[data-propose]").click();
  await expect(page.locator(".postlude-controls")).toContainText(
    "Château des Veilleurs",
  );
  await page.locator('[data-ready="1"]').click();
  await page.locator('[data-ready="2"]').click();
  await expect(page.locator(".postlude-dialogue")).toContainText(
    "nous gardons le contact",
    { ignoreCase: true },
  );
  await page.locator('[data-advance="1"]').click();
  await page.locator('[data-advance="2"]').click();
  await expect(page.locator(".summary-screen")).toBeVisible();
  const state = await page.evaluate(async () => {
    const M = await import(String("/src/main.ts"));
    return M.cooperativeSessionStatus().snapshot;
  });
  expect(state?.allianceName).toBe("Les Veilleurs");
  expect(state?.alliancePostlude?.stage).toBe("complete");
  expect(
    state?.units.filter((u: Unit) => u.id.startsWith("c2-recruit-")),
  ).toHaveLength(4);
  expect(state?.units.some((u: Unit) => u.campAlly)).toBe(false);
  expect(state?.resistanceRoster!.length).toBeGreaterThanOrEqual(4);
  expect(errors).toEqual([]);
});
test("Le Plan : deux illustrations de réparations et nouvelles règles conservées", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-action="narrative-plan"]').click();
  await page.locator('[data-plan-id="3"]').click();
  await expect(page.locator(".castle-repair-preview img")).toHaveCount(2);
  for (const img of await page.locator(".castle-repair-preview img").all())
    expect(
      await img.evaluate((im: HTMLImageElement) =>
        im.decode().then(() => im.naturalWidth),
      ),
    ).toBeGreaterThan(1000);
  await page.locator('[data-plan-id="4"]').click();
  await expect(page.locator("#plan-during")).toHaveValue(/35/);
  await page.locator('[data-plan-id="6"]').click();
  await expect(page.locator("#plan-during")).toHaveValue(/70/);
  await expect(page.locator("#plan-after")).toHaveValue(/cachées|discrètement/);
});

test("deux onglets : chacun choisit ses prisonniers, puis valide le même nom", async ({
  page: a,
  context,
}) => {
  await context.addInitScript(() =>
    localStorage.setItem("lte-coop-local-only", "true"),
  );
  await a.goto("/");
  await a.locator(".test-hub > summary").click();
  await a.locator('[data-action="alliance-review"]').click();
  await a.locator('.alliance-postlude [data-action="coop-menu"]').click();
  await a.locator("#coop-player-name").fill("Alice");
  await a.locator('[data-action="coop-current"]').click();
  const code = (await a.locator(".coop-code").innerText()).trim();
  const b = await context.newPage();
  await b.goto("/");
  await b.locator('[data-action="coop-menu"]').click();
  await b.locator("#coop-player-name").fill("Basile");
  await b.locator("#coop-code").fill(code);
  await b.locator('[data-action="coop-join"]').click();
  for (const p of [a, b])
    await expect(p.locator(".alliance-postlude")).toBeVisible();
  await expect(a.locator('[data-owner="2"]')).toBeDisabled();
  await expect(b.locator('[data-owner="1"]')).toBeDisabled();
  for (const [p, ids] of [
    [a, [0, 1]],
    [b, [2, 3]],
  ] as const)
    for (const i of ids) {
      await p.locator(`[data-recruit="c2-recruit-${i}"]`).click();
      for (const tab of [a, b])
        await expect(
          tab.locator(`[data-recruit="c2-recruit-${i}"] .assigned-pawn`),
        ).toBeVisible();
    }
  await a.locator('[data-ready="1"]').click();
  await expect(b.locator('[data-ready="1"]')).toContainText("Prêt");
  await b.locator('[data-ready="2"]').click();
  for (const p of [a, b])
    await expect(p.locator(".resistance-standard")).toHaveCount(4);
  await a.locator('[data-advance="1"]').click();
  await b.locator('[data-advance="2"]').click();
  for (const p of [a, b])
    await expect(p.locator("[data-alliance-name]")).toBeVisible();
  await b.locator("[data-alliance-name]").fill("Les Passagers");
  await b.locator("[data-propose]").click();
  await expect(a.locator("[data-alliance-name]")).toHaveValue("Les Passagers");
  await a.locator('[data-ready="1"]').click();
  await b.locator('[data-ready="2"]').click();
  for (const p of [a, b])
    await expect(p.locator(".postlude-dialogue")).toContainText(
      "Les Passagers",
    );
  for (const p of [a, b])
    expect(
      await p.evaluate(async () => {
        const M = await import(String("/src/main.ts"));
        return M.cooperativeSessionStatus().snapshot?.allianceName;
      }),
    ).toBe("Les Passagers");
});
