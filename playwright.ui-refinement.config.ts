import { defineConfig } from "@playwright/test";
const baseURL = `http://127.0.0.1:${process.env.MANGORA_UI_TEST_PORT ?? 4182}`;

export default defineConfig({
  testDir: "./test/ui-refinement-browser", outputDir: "./test-results/ui-refinement", fullyParallel: false,
  use: { baseURL, channel: "chrome", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
  webServer: { command: "node test/ui-refinement-browser/server.mjs", url: baseURL, reuseExistingServer: false },
});
