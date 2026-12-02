import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: "followup-playtest.spec.ts",
  timeout: 60000,
  expect: { timeout: 20000 },
  outputDir: "test-results/followup",
});
