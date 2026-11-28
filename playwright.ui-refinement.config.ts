import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./test/ui-refinement-browser", outputDir: "./test-results/ui-refinement", fullyParallel: false,
  use: { baseURL: "http://127.0.0.1:4182", channel: "chrome", screenshot: "only-on-failure", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 1000 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
  webServer: { command: "node test/ui-refinement-browser/server.mjs", url: "http://127.0.0.1:4182", reuseExistingServer: false },
});
