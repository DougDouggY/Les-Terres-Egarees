import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: [
    "interface-review.spec.ts",
    "future-terrain.spec.ts",
    "introduction.spec.ts",
    "portrait-refinements.spec.ts",
  ],
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: "test-results/interface-review",
});
