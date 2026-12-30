import { expect, test } from "@playwright/test";

test("store switch uses brand and destination, hides previous store, recovers from failure", async ({page}, info) => {
  await page.emulateMedia({reducedMotion:"reduce"});
  let release!:()=>void;
  const gate = new Promise<void>(resolve=>{ release=resolve; });
  const units = [
    {membershipId:"membership-demo",current:true,role:"OWNER",company:{id:"unit-demo",tradeName:"Mercado da Vila",unitCode:"LOJA-1"}},
    {membershipId:"membership-cake",current:false,role:"OWNER",company:{id:"unit-cake",tradeName:"Confeitaria",unitCode:"LOJA-2"}},
  ];
  await page.route("**/api/backend/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith("/auth/switch-company")){
      expect(route.request().postDataJSON()).toEqual({membershipId:"membership-cake"});
      expect(route.request().headers()["x-expected-company-id"]).toBe("unit-demo");
      await gate;
      return route.fulfill({status:403,json:{message:"Sem acesso"}});
    }
    return route.fulfill({json:path.endsWith("/group")?{units}:path.endsWith("/companies/current")?{id:"unit-demo",segment:"MARKET"}:path.endsWith("/notifications")?{items:[]}:{}});
  });
  await page.goto("/qa-store-transition");
  await expect(page.getByRole("heading",{name:"Bom dia, Marina."})).toBeVisible();
  if(info.project.name==="mobile") await page.getByRole("button",{name:"Abrir menu",exact:true}).first().click();
  await page.getByRole("button",{name:/Mercado da Vila/}).click();
  await page.getByRole("menuitem",{name:/Confeitaria/}).click();
  const state=page.getByRole("status").filter({has:page.getByRole("heading",{name:"Entrando na loja Confeitaria"})});
  try {
    await expect(state).toBeVisible();
    await expect(state.getByRole("img",{name:"Mangora"})).toBeVisible();
    await expect(state.locator('img[src*="guide"]')).toBeVisible();
    await expect(page.getByRole("heading",{name:"Bom dia, Marina."})).toHaveCount(0);
    await expect(state.locator('img[src*="guide"]')).toHaveJSProperty("complete",true);
    expect(await state.locator('img[src*="guide"]').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath("store-transition.png")});
  } finally { release(); }
  await expect(page.getByRole("heading",{name:"Bom dia, Marina."})).toBeVisible();
  await expect(page.getByRole("alert").filter({hasText:"Sem acesso"})).toBeVisible();
});

test("keeps the commercial workspace across tabs and picks up the new store permissions", async ({ page, context, baseURL }, info) => {
  await context.addCookies([{ name: "qa-unit", value: "unit-demo", url: baseURL! }]);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const requests: Array<{ path: string; unit: string | undefined }> = [];
  const market = {
    id: "unit-demo", tradeName: "Mercado da Vila", slug: "mercado-da-vila",
    segment: "MARKET", status: "ACTIVE", subscriptionPlan: "BUSINESS", publicOrderConfig: { enabled: true },
  };
  const cake = {
    id: "unit-cake", tradeName: "Confeitaria", slug: "confeitaria",
    segment: "RESTAURANT", status: "ACTIVE", subscriptionPlan: "START", publicOrderConfig: { enabled: true },
    modules: { pos: false, orders: false, scheduledOrders: false },
  };
  await context.route("**/api/backend/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/backend", "");
    const unit = route.request().headers()["x-expected-company-id"];
    const company = unit === cake.id ? cake : market;
    requests.push({ path, unit });
    if (path === "/auth/switch-company") {
      expect(unit).toBe(market.id);
      expect(route.request().postDataJSON()).toEqual({ membershipId: "membership-cake" });
      await gate;
      return route.fulfill({
        headers: { "Set-Cookie": "qa-unit=unit-cake; Path=/" },
        json: { company: { ...cake, accessBlocked: false }, security: { nextStep: null } },
      });
    }
    const fixtures: Record<string, unknown> = {
      "/companies/current": company,
      "/companies/group": { units: [
        { current: company.id === market.id, membershipId: "membership-demo", role: "OWNER", company: market },
        { current: company.id === cake.id, membershipId: "membership-cake", role: "SELLER", company: cake },
      ] },
      "/orders": [{ status: "NEW" }],
      "/scheduled-orders": [],
      "/cash-registers/current": null,
      "/notifications": { items: [] },
    };
    return route.fulfill({ json: fixtures[path] ?? {} });
  });

  const secondTab = await context.newPage();
  await secondTab.goto("/clientes/novo");
  await expect(secondTab.getByRole("link", { name: "Alternar para Gestão da Loja" })).toBeVisible();
  await page.goto("/vendas/visao-geral");
  await expect(page.getByRole("main").getByRole("link", { name: /\/pedido\/mercado-da-vila$/ })).toBeVisible();
  if (info.project.name === "mobile") await page.getByRole("button", { name: "Abrir menu", exact: true }).click();

  await page.getByRole("button", { name: /Mercado da Vila/ }).click();
  await page.getByRole("menuitem", { name: /Confeitaria/ }).click();
  try {
    await expect(page.getByRole("heading", { name: "Entrando na loja Confeitaria" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /\/pedido\/mercado-da-vila$/ })).toHaveCount(0);
  } finally {
    release();
  }

  await expect(page).toHaveURL(/\/vendas\/visao-geral\?toast=/);
  await expect(secondTab).toHaveURL(/\/vendas\/visao-geral$/);
  for (const tab of [page, secondTab]) {
    await expect(tab.getByRole("button", { name: /Marina Costa Vendedor/ })).toBeVisible();
    await expect(tab.getByRole("main").getByRole("heading", { name: "Caixa" })).toHaveCount(0);
    await expect(tab.getByRole("main").getByRole("heading", { name: "Pedidos recentes em andamento" })).toHaveCount(0);
    await expect(tab.getByRole("main").getByRole("link", { name: /\/pedido\// })).toHaveCount(0);
    if (info.project.name === "mobile") await tab.getByRole("button", { name: "Abrir menu", exact: true }).click();
    const menu = tab.locator("aside");
    await menu.getByRole("button", { name: "Clientes", exact: true }).click();
    await expect(menu.getByRole("link", { name: "Clientes", exact: true })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Canais de venda" })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Abrir PDV" })).toHaveCount(0);
  }
  expect(requests).toContainEqual({ path: "/companies/current", unit: cake.id });
  expect(requests).not.toContainEqual({ path: "/cash-registers/current", unit: cake.id });
  expect(requests).not.toContainEqual({ path: "/orders", unit: cake.id });
});
