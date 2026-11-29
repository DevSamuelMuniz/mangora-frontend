import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
test("capture actual dashboard components with sample data", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/product-capture");
  await expect(page.locator("#real-product-capture")).toBeVisible();
  await mkdir("public/marketing", { recursive: true });
  await page.locator("#real-product-capture").screenshot({ path: "public/marketing/dashboard.jpg", type: "jpeg", quality: 88 });
});
