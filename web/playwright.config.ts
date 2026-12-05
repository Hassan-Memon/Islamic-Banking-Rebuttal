import { defineConfig } from "@playwright/test";

/**
 * Browser checks of the built site (run `npm run build` first, then `npm run test:e2e`).
 * CHROME_PATH may point at an installed Chromium when Playwright's own build is not downloaded.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  workers: 1, // Nastaliq pages are heavy to lay out; one at a time keeps a small machine responsive
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3011",
    viewport: { width: 1280, height: 900 },
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
  webServer: { command: "node scripts/serve-out.mjs", url: "http://127.0.0.1:3011/ur/", reuseExistingServer: true },
});
