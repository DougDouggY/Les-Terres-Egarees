import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: ["online-cooperation.spec.ts", "cooperative-lobby.spec.ts"],
  timeout: 120000,
  expect: { timeout: 20000 },
  outputDir: "test-results/coop",
  webServer: [
    {
      command:
        "WRANGLER_SEND_METRICS=false XDG_CONFIG_HOME=/tmp/lte-wrangler-config npx wrangler dev --config worker/wrangler.jsonc --local --ip 127.0.0.1 --port 9000",
      url: "http://127.0.0.1:9000/health",
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: "npm run dev -- --port 5173 --strictPort",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
});
