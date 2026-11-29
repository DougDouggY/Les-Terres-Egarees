import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: "prologue-revision.spec.ts",
  timeout: 120000,
  expect: { timeout: 20000 },
  outputDir: "test-results/prologue-revision",
});
