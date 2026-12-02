import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: "novice-refresh.spec.ts",
  timeout: 60000,
  expect: { timeout: 20000 },
  outputDir: "test-results/novices",
});
