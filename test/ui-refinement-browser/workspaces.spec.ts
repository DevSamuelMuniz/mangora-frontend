import { expect, test } from "@playwright/test";

test("alternates between the store and sales menus from the header", async ({ page }, info) => {
  if (info.project.name === "mobile") await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/dashboard");
  const menuToggle = page.getByRole("button", { name: "Abrir menu" });
  const sidebar = page.locator("aside");

  if (await menuToggle.isVisible()) await menuToggle.click();
  await sidebar.getByRole("button", { name: "Suprimentos" }).click();
  await expect(sidebar.getByRole("link", { name: "Estoque", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Clientes", exact: true })).toHaveCount(0);
  const closeMenu = sidebar.getByRole("button", { name: "Fechar menu" });
  if (await closeMenu.isVisible()) await closeMenu.click();

  await page.getByRole("link", { name: "Alternar para Vendas e Clientes" }).click();
  await expect(page).toHaveURL(/\/vendas\/visao-geral$/);
  await expect(page.getByRole("link", { name: "Alternar para Gestão da Loja" })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (await menuToggle.isVisible()) await menuToggle.click();
  await sidebar.getByRole("button", { name: "Clientes", exact: true }).click();
  await expect(sidebar.getByRole("link", { name: "Clientes", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Canais de venda" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Estoque", exact: true })).toHaveCount(0);

  await page.goto("/clientes/novo");
  await expect(page.getByRole("link", { name: "Alternar para Gestão da Loja" })).toBeVisible();
  await page.getByRole("link", { name: "Alternar para Gestão da Loja" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});


test("keeps a settings draft when workspace navigation is canceled", async ({ page }) => {
  await page.route("**/api/backend/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/companies/current")) {
      await route.fulfill({ json: { id: "unit-demo", tradeName: "Mercado da Vila", segment: "MARKET" } });
    } else {
      await route.fulfill({ json: path.endsWith("/group") ? { units: [] } : { items: [] } });
    }
  });

  await page.goto("/configuracoes");
  const field = page.getByLabel("Nome fantasia", { exact: true });
  await field.fill("Alteração pendente");
  await expect(page.getByText("Alterações não salvas", { exact: true })).toBeVisible();

  const confirmation = page.waitForEvent("dialog").then(async (dialog) => {
    expect(dialog.type()).toBe("confirm");
    await dialog.dismiss();
  });
  await page.getByRole("link", { name: "Alternar para Vendas e Clientes" }).click();
  await confirmation;
  await expect(page).toHaveURL(/\/configuracoes$/);
  await expect(field).toHaveValue("Alteração pendente");
});

test("shows the cash and order queues and the active store's share link", async ({ page }) => {
  await page.route("**/api/backend/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/backend", "");
    const fixtures: Record<string, unknown> = {
      "/companies/current": {
        id: "unit-demo", status: "ACTIVE", slug: "mercado-da-vila", segment: "MARKET",
        subscriptionPlan: "BUSINESS", publicOrderConfig: { enabled: true },
      },
      "/cash-registers/current": { status: "OPEN", openedAt: "2026-12-29T13:00:00Z" },
      "/orders": [{ status: "NEW" }, { status: "NEW" }, { status: "COMPLETED" }],
      "/scheduled-orders": [{ status: "CONFIRMED" }, { status: "DELIVERED" }],
      "/companies/group": { units: [] },
      "/notifications": { items: [] },
    };
    await route.fulfill({ json: fixtures[path] ?? {} });
  });

  await page.goto("/vendas/visao-geral");
  const operations = page.getByRole("region", { name: "Operação comercial" });
  await expect(operations.getByText("Caixa aberto", { exact: true })).toBeVisible();
  const queue = operations.getByRole("heading", { name: "Pedidos recentes em andamento" }).locator("..");
  await expect(queue.getByRole("definition")).toHaveText(["2", "0", "0"]);
  const link = operations.getByRole("link", { name: /\/pedido\/mercado-da-vila$/ });
  await expect(link).toHaveAttribute("href", "https://www.mangora.com.br/pedido/mercado-da-vila");
  await expect(operations.getByRole("button", { name: "Copiar link" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("opens each commercial settings tab by URL and preserves a public link draft", async ({ page }) => {
  const company = {
    id: "unit-demo", status: "ACTIVE", tradeName: "Mercado da Vila", slug: "mercado-da-vila",
    segment: "MARKET", subscriptionPlan: "BUSINESS", phone: "81987654321",
    publicOrderConfig: { enabled: true }, scheduledOrderDailyCapacity: 8,
  };
  await page.route("**/api/backend/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = path.endsWith("/companies/current") ? company : path.endsWith("/group") ? { units: [] } : path.endsWith("/notifications") ? { items: [] } : [];
    await route.fulfill({ json });
  });

  await page.goto("/configuracoes");
  await expect(page.getByRole("button", { name: /^Link público/ })).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "Canais de venda", exact: true }).click();
  const tabs = page.getByRole("main").getByRole("navigation", { name: "Seções de configurações" });
  await expect(tabs.getByRole("link", { name: /^Link público/ })).toHaveAttribute("aria-current", "page");
  const share = page.getByRole("link", { name: "Compartilhar no WhatsApp" });
  await expect(share).toHaveAttribute("href", "https://wa.me/?text=https%3A%2F%2Fwww.mangora.com.br%2Fpedido%2Fmercado-da-vila");
  await page.getByRole("button", { name: "Configurar link" }).click();
  const slug = page.locator("#public-slug");
  await slug.fill("rascunho-de-endereco");
  await expect(share).toHaveAttribute("href", "https://wa.me/?text=https%3A%2F%2Fwww.mangora.com.br%2Fpedido%2Fmercado-da-vila");
  const dismissed = page.waitForEvent("dialog").then(async (dialog) => {
    expect(dialog.type()).toBe("confirm");
    await dialog.dismiss();
  });
  await tabs.getByRole("link", { name: /^Pedidos e encomendas/ }).click();
  await dismissed;
  await expect(page).toHaveURL(/\/vendas\/canais$/);
  await expect(slug).toHaveValue("rascunho-de-endereco");

  await slug.fill(company.slug);
  await tabs.getByRole("link", { name: /^Pedidos e encomendas/ }).click();
  await expect(page).toHaveURL(/\/vendas\/canais\?secao=orders$/);
  await expect(tabs.getByRole("link", { name: /^Pedidos e encomendas/ })).toHaveAttribute("aria-current", "page");
});
