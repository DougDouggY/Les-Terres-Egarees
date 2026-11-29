import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: [
    "equipment-trophies.spec.ts",
    "inventory-logos.spec.ts",
    "equipment-review.spec.ts",
    "interface-review.spec.ts",
    "introduction.spec.ts",
  ],
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: "test-results/equipment-trophies",
});
