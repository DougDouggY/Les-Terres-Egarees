import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: ["equipment-review.spec.ts", "interface-review.spec.ts"],
  timeout: 90000,
  outputDir: "test-results/equipment",
});
