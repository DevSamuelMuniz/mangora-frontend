import { expect, test } from "@playwright/test";

test("configurações: salvar sempre acessível, rascunho real, erro, envio e foco", async ({ page }, info) => {
  let company = { id:"unit-demo", tradeName:"Mercado da Vila", legalName:"Mercado Vila Ltda", segment:"MARKET", defaultPayment:"PIX", maximumDiscount:10, lowStockNotification:true, allowPendingSales:true, sessionTimeout:30, loginAttempts:5 };
  let patchRequests = 0;
  let failNext = true;
  let finishSave: (() => void) | undefined;
  await page.route("**/api/backend/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/companies/current")) {
      if (route.request().method() === "PATCH") {
        patchRequests += 1;
        if (failNext) { failNext=false; return route.fulfill({status:400,json:{message:"Falha de teste"}}); }
        await new Promise<void>(resolve => { finishSave=resolve; });
        company = {...company, ...route.request().postDataJSON()};
      }
      return route.fulfill({json:company});
    }
    if (path.endsWith("/auth/me")) return route.fulfill({json:{user:{locale:"pt-BR",country:"BR",preferredCurrency:"BRL",timezone:"America/Sao_Paulo"}}});
    return route.fulfill({json:path.endsWith("/group")?{units:[]}:path.endsWith("/notifications")?{items:[]}:{}});
  });
  await page.goto("/configuracoes");
  const save = page.getByRole("button",{name:"Salvar alterações",exact:true});
  const bar=page.locator("[data-settings-save-bar]");
  const tradeName=page.getByLabel("Nome fantasia",{exact:true});
  await expect(tradeName).toHaveValue("Mercado da Vila");
  await expect(save).toBeDisabled();
  await expect(bar.getByText("Tudo salvo")).toBeVisible();
  async function expectDocked() {
    const r=await bar.boundingBox();
    expect(r).not.toBeNull();
    expect(r!.y).toBeGreaterThanOrEqual(0);
    expect(r!.y+r!.height).toBeLessThanOrEqual(page.viewportSize()!.height+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await expectDocked();
  await tradeName.fill("Mercado Nova Vila");
  await expect(save).toBeEnabled();
  await expect(bar.getByText("Alterações não salvas")).toBeVisible();
  await page.locator("summary").filter({ hasText: "Dados de cadastro" }).click();
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
  await expectDocked();
  const state=page.getByLabel("Estado",{exact:true});
  await state.focus();
  await expect(state).toBeFocused();
  const lastFieldRect=await state.boundingBox();
  const barRect=await bar.boundingBox();
  expect(lastFieldRect!.y+lastFieldRect!.height).toBeLessThanOrEqual(barRect!.y+1);
  await page.evaluate(()=>scrollTo(0,0));
  await expectDocked();
  await page.screenshot({path:info.outputPath("settings-save-top.png")});
  await save.click();
  await expect(bar.getByText("Falha de teste")).toBeVisible();
  await expect(save).toBeEnabled();
  await expect(tradeName).toHaveValue("Mercado Nova Vila");
  await save.click();
  await expect(page.getByRole("button",{name:"Salvando...",exact:true})).toBeDisabled();
  expect(finishSave).toBeDefined();
  finishSave!();
  await expect(bar.getByText("Tudo salvo")).toBeVisible();
  await expect(save).toBeDisabled();
  await expect(tradeName).toHaveValue("Mercado Nova Vila");
  expect(patchRequests).toBe(2);
  await tradeName.fill("Alteração pendente");
  await expect(save).toBeEnabled();
  await page.getByRole("button",{name:/^Notificações /}).click();
  const dialog=page.getByRole("dialog",{name:"Descartar alterações?"});
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Continuar editando"}).click();
  await expect(dialog).not.toBeVisible();
  await expect(tradeName).toHaveValue("Alteração pendente");
  await tradeName.fill("Mercado Nova Vila");
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: /^Área e módulos/ }).click();
  const kitchen = page.locator('input[name="module:kitchen"]');
  await kitchen.evaluate((el: HTMLInputElement) => el.click());
  await expect(save).toBeEnabled();
  await kitchen.evaluate((el: HTMLInputElement) => el.click());
  await expect(save).toBeDisabled();
  await page.getByRole("radio",{name:/Restaurante e delivery/}).click();
  await expect(save).toBeEnabled();
  await page.getByRole("button",{name:/^Preferências Idioma e operação$/}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Descartar e sair"}).click();
  await page.locator("summary").filter({ hasText: "Alterar idioma, país, moeda e fuso" }).click();
  await expect(page.getByLabel("Moeda",{exact:true})).toHaveValue("BRL");
  await expect(save).toBeDisabled();
  await page.getByLabel("Moeda",{exact:true}).selectOption("USD");
  await expect(save).toBeEnabled();
  await page.getByLabel("Moeda",{exact:true}).selectOption("BRL");
  await expect(save).toBeDisabled();
});
