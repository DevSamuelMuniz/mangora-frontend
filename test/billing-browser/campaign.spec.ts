import { test, expect } from "@playwright/test";

const config = { theme: "black-friday", promotionEnabled: true, headline: "Sua loja no próximo nível. Pela metade do preço.", description: "PDV, estoque e financeiro juntos.", ctaLabel: "Quero aproveitar", discountPercent: 50, discountMonths: 3, startsAt: null, endsAt: null };

test("Christmas preset replaces commercial settings and persists all eligible plans", async ({ page }) => {
  let saved = { ...config, eligiblePlans: ["START"], campaignName: "Black Friday Mangora" };
  await page.route("**/api/backend/system-admin/landing", route => {
    if (route.request().method() === "PATCH") saved = route.request().postDataJSON();
    return route.fulfill({ json: saved });
  });
  await page.goto("/campaign-editor");
  await page.getByRole("button", { name: "Usar Natal: 25% por 3 meses", exact: true }).click();
  await expect(page.locator(".campaign-preview--christmas")).toContainText("25%");
  await expect(page.getByLabel("Desconto (%)", { exact: true })).toHaveValue("25");
  await expect(page.getByLabel("Duração (meses)")).toHaveValue("3");
  await expect(page.getByLabel("Nome da campanha")).toHaveValue("Natal Mangora");
  await expect(page.getByLabel("Título principal")).toHaveValue("Neste Natal, o presente é para o seu negócio.");
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("status")).toContainText("Alterações publicadas");
  expect(saved).toMatchObject({ theme: "christmas", discountPercent: 25, discountMonths: 3, promotionEnabled: true, eligiblePlans: ["START", "BUSINESS", "PREMIUM"] });
  await page.reload();
  await expect(page.locator(".campaign-preview--christmas")).toBeVisible();
});

test("campaign editor publishes a persisted offer and keeps a failed draft", async ({ page }) => {
  let saved = { ...config };
  let fail = true;
  await page.route("**/api/backend/system-admin/landing", async route => {
    if (route.request().method() === "PATCH") {
      if (fail) return route.fulfill({ status: 503, json: { message: "Servidor indisponível. Tente novamente." } });
      saved = route.request().postDataJSON();
    }
    await route.fulfill({ json: saved });
  });
  await page.goto("/campaign-editor");
  await expect(page.getByLabel("Desconto (%)", { exact: true })).toHaveValue("50");
  await expect(page.getByLabel("Duração (meses)")).toHaveValue("3");
  await page.getByLabel("Título principal").fill("Black Friday para sua loja");
  await expect(page.locator(".campaign-preview h4")).toHaveText("Black Friday para sua loja");
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("alert")).toContainText("Servidor indisponível");
  await expect(page.getByLabel("Título principal")).toHaveValue("Black Friday para sua loja");
  fail = false;
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("status")).toContainText("Alterações publicadas");
  expect(saved.headline).toBe("Black Friday para sua loja");
  await page.reload();
  await expect(page.getByLabel("Título principal")).toHaveValue(saved.headline);
  await expect(page.getByRole("button", { name: "Publicar alterações" })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/campaign-editor-${test.info().project.name}.png`, fullPage: true });
});

test("campaign editor validates dates, changes themes and applies the preset", async ({ page }) => {
  await page.route("**/api/backend/system-admin/landing", route => route.fulfill({ json: config }));
  await page.goto("/campaign-editor");
  await page.getByRole("button", { name: /^Original/ }).click();
  await expect(page.locator(".campaign-preview--black")).toHaveCount(0);
  await page.getByRole("button", { name: "Usar Black Friday" }).click();
  await expect(page.locator(".campaign-preview--black")).toBeVisible();
  await page.getByLabel("Início (opcional)").fill("2026-12-01");
  await page.getByLabel("Término exclusivo (opcional)").fill("2026-11-01");
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("alert")).toContainText("posterior ao início");
  await expect(page.getByLabel("Término exclusivo (opcional)")).toBeFocused();
  await expect(page.getByLabel("Término exclusivo (opcional)")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Ativar promoção").uncheck();
  await expect(page.locator(".campaign-preview__discount")).toHaveCount(0);
});

test("layout library restores each page's text after switching and publishing", async ({ page }) => {
  let saved = { ...config };
  await page.route("**/api/backend/system-admin/landing", route => {
    if (route.request().method() === "PATCH") saved = route.request().postDataJSON();
    return route.fulfill({ json: saved });
  });
  await page.goto("/campaign-editor");
  await page.getByLabel("Título principal").fill("Minha Black Friday personalizada");
  await page.getByRole("button", { name: /^Original/ }).focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^Original/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Título principal")).toHaveValue("Vendas, estoque e financeiro. Tudo sob controle.");
  await page.getByLabel("Título principal").fill("Minha página original personalizada");
  await page.getByRole("button", { name: /^Vitrine do produto/ }).click();
  await expect(page.locator(".campaign-preview--showcase")).toBeVisible();
  await page.getByRole("button", { name: /^Editorial/ }).click();
  await expect(page.locator(".campaign-preview--editorial")).toBeVisible();
  await page.getByRole("button", { name: /^Black Friday/ }).click();
  await expect(page.getByLabel("Título principal")).toHaveValue("Minha Black Friday personalizada");
  await expect(page.getByLabel("Desconto (%)", { exact: true })).toHaveValue("50");
  await expect(page.getByLabel("Duração (meses)")).toHaveValue("3");
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("status")).toContainText("Alterações publicadas");
  await page.reload();
  await page.getByRole("button", { name: /^Original/ }).click();
  await expect(page.getByLabel("Título principal")).toHaveValue("Minha página original personalizada");
  await page.getByLabel("Ativar promoção").uncheck();
  await page.getByRole("button", { name: /^Editorial/ }).click();
  await expect(page.getByLabel("Ativar promoção")).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/layout-library-${test.info().project.name}.png`, fullPage: true });
});

test("campaign loading failure provides explicit retry", async ({ page }) => {
  let fail = true;
  await page.route("**/api/backend/system-admin/landing", route => route.fulfill(fail ? { status: 503, json: { message: "Falha ao carregar." } } : { json: config }));
  await page.goto("/campaign-editor");
  await expect(page.getByRole("alert")).toHaveText("Falha ao carregar.");
  fail = false;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByLabel("Título principal")).toHaveValue(config.headline);
  await page.getByLabel("Título principal").focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("#campaign-description")).toBeFocused();
});

test("campaign name, banner, eligible plans and rules are persisted with validation", async ({ page }) => {
  let saved = { ...config, campaignName: "Campanha Mangora", bannerText: "", commercialRules: "", eligiblePlans: ["START"] };
  await page.route("**/api/backend/system-admin/landing", route => {
    if (route.request().method() === "PATCH") saved = route.request().postDataJSON();
    return route.fulfill({ json: saved });
  });
  await page.goto("/campaign-editor");
  await page.getByLabel("Nome da campanha").fill("Black Friday Mangora");
  await page.getByLabel("Texto do banner (opcional)").fill("Mais controle por menos");
  await page.getByLabel("Condições complementares (opcional)").fill("Consulte os planos elegíveis.");
  await page.locator("#campaign-eligible-START").uncheck();
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("alert")).toContainText("pelo menos um plano");
  await expect(page.locator("#campaign-eligible-START")).toBeFocused();
  await page.locator("#campaign-eligible-PREMIUM").check();
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("status")).toContainText("Alterações publicadas");
  expect(saved.eligiblePlans).toEqual(["PREMIUM"]);
  expect(saved.bannerText).toBe("Mais controle por menos");
});

test("New Year preset replaces commercial settings and persists all eligible plans, keeping Christmas available", async ({ page }) => {
  let saved = { ...config, eligiblePlans: ["START"], campaignName: "Natal Mangora" };
  await page.route("**/api/backend/system-admin/landing", route => {
    if (route.request().method() === "PATCH") saved = route.request().postDataJSON();
    return route.fulfill({ json: saved });
  });
  await page.goto("/campaign-editor");
  await expect(page.getByRole("button", { name: "Usar Natal: 25% por 3 meses", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Usar Ano Novo: 20% por 3 meses", exact: true }).click();
  await expect(page.locator(".campaign-preview--new-year")).toContainText("20%");
  await expect(page.getByLabel("Desconto (%)", { exact: true })).toHaveValue("20");
  await expect(page.getByLabel("Duração (meses)")).toHaveValue("3");
  await expect(page.getByLabel("Nome da campanha")).toHaveValue("Ano Novo Mangora");
  await expect(page.getByLabel("Título principal")).toHaveValue("Comece o ano com o negócio em ordem.");
  await page.getByRole("button", { name: "Publicar alterações" }).click();
  await expect(page.getByRole("status")).toContainText("Alterações publicadas");
  expect(saved).toMatchObject({ theme: "new-year", discountPercent: 20, discountMonths: 3, promotionEnabled: true, eligiblePlans: ["START", "BUSINESS", "PREMIUM"] });
  await page.reload();
  await expect(page.locator(".campaign-preview--new-year")).toBeVisible();
});
