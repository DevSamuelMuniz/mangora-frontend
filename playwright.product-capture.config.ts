import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir: "./test/products-browser", testMatch: "capture.spec.ts", use: { baseURL: "http://127.0.0.1:4176", channel: "chrome", viewport: { width: 1360, height: 900 } }, webServer: { command: "node test/products-browser/server.mjs", url: "http://127.0.0.1:4176", reuseExistingServer: false } });
