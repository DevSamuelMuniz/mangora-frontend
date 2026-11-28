import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  let company = { id: "unit-demo", segment: "MARKET" };
  await page.route("**/api/backend/companies/**", async (route) => {
    if (route.request().url().endsWith("/group")) return route.fulfill({ json: { units: [] } });
    if (route.request().method() === "PATCH") company = { ...company, ...route.request().postDataJSON() };
    await route.fulfill({ json: company });
  });
});
test("native selector changes shortcuts, saves and survives reload", async ({ page }, info) => {
  await page.goto("/dashboard");
  const select = page.getByRole("combobox", { name: "Seu tipo de negócio" });
  await expect(select).toHaveValue("MARKET");
  await select.focus();
  await page.keyboard.press("Alt+ArrowDown");
  await page.keyboard.press("Escape");
  await select.selectOption("CLOTHING");
  await expect(page.getByRole("status")).toContainText("Segmento salvo");
  await expect(page.locator("main").getByRole("link", { name: "Etiquetas" })).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "Lotes & custo" })).toHaveCount(0);
  await page.reload();
  await expect(select).toHaveValue("CLOTHING");
  await select.selectOption("SALON");
  await expect(page.locator("main").getByRole("link", { name: "Serviços" })).toHaveCount(1);
  await expect(select).toHaveValue("SALON");
  await page.screenshot({ path: info.outputPath("profile-sidebar.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
test("failed save keeps the previous profile", async ({ page }) => {
  await page.goto("/dashboard");
  await page.route("**/api/backend/companies/current", async (route) => {
    if (route.request().method() === "PATCH") return route.fulfill({ status: 503, json: { message: "Offline" } });
    return route.fulfill({ json: { id: "unit-demo", segment: "MARKET" } });
  });
  await page.getByRole("combobox").selectOption("CLOTHING");
  await expect(page.getByRole("status")).toContainText("Não foi possível salvar");
  await expect(page.getByRole("combobox")).toHaveValue("MARKET");
});
test("cashier sees a read-only profile and no restricted modules", async ({ page }) => {
  await page.goto("/dashboard?role=CASHIER");
  await expect(page.getByRole("combobox")).toBeDisabled();
  await page.getByRole("button", { name: "Mostrar todos os módulos" }).click();
  await page.getByRole("button", { name: "Catálogo" }).click();
  await expect(page.locator("aside").getByRole("link", { name: "Serviços" })).toHaveCount(0);
});
