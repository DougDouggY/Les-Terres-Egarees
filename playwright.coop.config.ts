import { defineConfig } from "@playwright/test";
import base from "./playwright.plan.config";
export default defineConfig({
  ...base,
  testMatch: ["online-cooperation.spec.ts"],
  timeout: 90000,
  expect: { timeout: 20000 },
  outputDir: "test-results/coop",
  webServer: [
    {
      command: "npx peerjs --port 9000 --path /coop",
      url: "http://127.0.0.1:9000/coop",
      reuseExistingServer: false,
    },
    {
      command:
        "VITE_COOP_SIGNAL_URL=http://127.0.0.1:9000/coop npm run dev -- --port 5173 --strictPort",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
});
