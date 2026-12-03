import { test, expect } from "@playwright/test";
import { unlockEditor } from "./editor-navigation";
async function open(page: any) {
  await page.goto("/");
  await unlockEditor(page);
  await page.locator(".test-hub > summary").click();
  await page.locator("[data-action=trainee-trial]").click();
  await expect(page.locator("[data-contact-canvas]")).toBeVisible();
  await expect(page.locator("[data-contact-play-animation]")).toBeEnabled();
}
test("novices : nouveaux atlas sur carte et en combat, pas, attaque et cadre de vitalité", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  for (const [cls, slug] of [
    ["squire", "squire"],
    ["young_viking", "young-viking"],
  ]) {
    await page
      .locator("[data-contact-character]")
      .selectOption(`trainee-${cls}`);
    await expect(page.locator("[data-contact-play-animation]")).toBeEnabled();
    const actual = await page.evaluate(
      async ({ cls }) => {
        const E = await import(String("/src/engine.ts")),
          R = await import(String("/src/sprites/resources.ts")),
          S = await import(String("/src/sprites/combat-skins.ts")),
          C = await import(String("/src/sprites/catalog.ts"));
        const u = E.makeClassUnit(
          "proof",
          1,
          1,
          cls,
          "Novice",
          0,
          0,
          "male",
          cls === "squire"
            ? ["man_at_arms", "spearman"]
            : ["raider", "nordic_blade"],
        );
        const p = R.unitSpriteProfile(u),
          b = S.combatSkin(p).profile;
        const color = E.colorForUnit(
          { player1: "green", player2: "yellow", enemies: "pink" },
          u,
        );
        const greenPixels = async (profile: any, action: string) => {
          const clip = C.resolveClip(profile, action);
          await R.spriteImage(clip.source).decode();
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 160;
          const ctx = canvas.getContext("2d")!;
          const count = (teamColor?: typeof color) => {
            ctx.clearRect(0, 0, 160, 160);
            R.drawResourceFrame(
              ctx,
              profile,
              action,
              0,
              0,
              0,
              160,
              160,
              true,
              teamColor,
            );
            const pixels = ctx.getImageData(0, 0, 160, 160).data;
            let green = 0;
            for (let i = 0; i < pixels.length; i += 4) {
              const [r, g, b, a] = pixels.subarray(i, i + 4);
              if (a > 200 && g > r + 20 && g > b + 10) green++;
            }
            return green;
          };
          return count(color) - count();
        };
        return {
          mapGreen: await greenPixels(p, "idle"),
          combatGreen: await greenPixels(b, "attack"),
          map: C.resolveClip(p, "idle").source,
          move: C.resolveClip(b, "move").source,
          attack: C.resolveClip(b, "attack").source,
        };
      },
      { cls },
    );
    expect(
      [actual.map, actual.move, actual.attack].every(
        (s) => s === `tactical/novice-refresh-${slug}.png`,
      ),
    ).toBe(true);
    expect(actual.mapGreen).toBeGreaterThan(100);
    expect(actual.combatGreen).toBeGreaterThan(100);
    await page.locator("[data-contact-animation]").selectOption("move");
    await page.locator("[data-contact-play-animation]").click();
    await expect(page.locator("[data-contact-canvas]")).toHaveAttribute(
      "data-profile",
      new RegExp(cls),
    );
    await page.waitForTimeout(650);
    await page.screenshot({ path: `/tmp/lte-${slug}-new-motion.png` });
    await page.locator("[data-contact-animation]").selectOption("attack");
    await page.locator("[data-contact-play-animation]").click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: `/tmp/lte-${slug}-new-attack.png` });
  }
  await expect(page.locator(".etched-vitality")).toHaveCount(2);
  const image = page.locator(".vitality-art image").first();
  await expect(image).toHaveAttribute("href", /vitality-frame/);
  const dimensions = await page
    .locator(".etched-vitality")
    .first()
    .boundingBox();
  expect(dimensions!.width).toBeGreaterThan(100);
  expect(dimensions!.height).toBeGreaterThan(15);
  expect(errors).toEqual([]);
});
test("vitalité : remplissage et PV restent synchronisés sur le cadre propre au jeu", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(async () => {
    const { animateHp } = await import(String("/src/ui/value-animation.ts"));
    const { combatHud } = await import(String("/src/ui/combat-hud.ts"));
    const fixture = document.createElement("section");
    fixture.id = "vitality-proof";
    fixture.style.cssText =
      "position:fixed;inset:30%;z-index:9999;background:#152421";
    const unit = {
      name: "Test",
      weapon: "Épée",
      hp: 24,
      maxHp: 24,
      hit: 95,
      damage: 6,
      color: [30, 70, 100],
    };
    fixture.innerHTML = combatHud([
      { ...unit, id: "proof-left" },
      { ...unit, id: "proof-right" },
    ]);
    document.body.append(fixture);
    animateHp(fixture, "proof-left", 24, 6, 24, 80);
  });
  await expect(
    page.locator("#vitality-proof .etched-vitality").first(),
  ).toHaveAttribute("data-life-state", "critical");
  await expect(page.locator("#value-proof-left")).toHaveText("6 / 24 PV");
  await expect(page.locator("#hp-proof-left")).toHaveAttribute("style", /25%/);
  await page.screenshot({ path: "/tmp/lte-vitality-frame-preview.png" });
});
