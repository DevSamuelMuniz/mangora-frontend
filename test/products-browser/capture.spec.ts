import { test, expect } from "@playwright/test";
test("capture the real product catalog using sample records", async ({ page }) => {
  const names = ["Camiseta básica", "Calça jeans", "Boné", "Camisa de algodão", "Bermuda", "Jaqueta"];
  const products = names.map((name, index) => ({ id: `sample-${index}`, itemType: "PRODUCT", name, sku: `DEMO-${index + 1}`, category: "Vestuário", price: [59.9, 99.9, 30, 79.9, 69.9, 149.9][index], stock: [3, 18, 12, 8, 20, 4][index], reservedStock: 0, minimumStock: 5, trackStock: true, active: true, imageUrl: null }));
  await page.route("**/api/backend/products", route => route.fulfill({ json: products }));
  await page.goto("/produtos");
  await expect(page.getByText("Camiseta básica", { exact: true }).first()).toBeVisible();
  await page.screenshot({ path: "public/marketing/products.jpg", type: "jpeg", quality: 88 });
});
