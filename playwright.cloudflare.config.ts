import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: "cloudflare-hosting.spec.ts",
  timeout: 120000,
  expect: { timeout: 20000 },
  outputDir: "test-results/cloudflare",
  use: { ...base.use, baseURL: "http://127.0.0.1:9010" },
  webServer: {
    command:
      "npm run build && WRANGLER_SEND_METRICS=false XDG_CONFIG_HOME=/tmp/lte-wrangler-config npx wrangler dev --config wrangler.jsonc --local --ip 127.0.0.1 --port 9010 --inspector-port 9235",
    url: "http://127.0.0.1:9010/health",
    reuseExistingServer: false,
    timeout: 180000,
  },
});
