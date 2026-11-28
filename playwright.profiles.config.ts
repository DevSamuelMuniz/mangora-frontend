import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./test/profiles-browser", outputDir: "./test-results/profiles", fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:4181", channel: "chrome", screenshot: "only-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1366, height: 900 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
  webServer: { command: "node test/profiles-browser/server.mjs", url: "http://127.0.0.1:4181", reuseExistingServer: false },
});
