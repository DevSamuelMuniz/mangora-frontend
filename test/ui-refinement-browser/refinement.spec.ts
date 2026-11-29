import { expect,test } from "@playwright/test";
test.beforeEach(async ({page})=>{
  const product={id:"demo-product",itemType:"PRODUCT",name:"Café da Vila",sku:"CAF-001",barcode:"7891234567890",category:"Mercearia",price:18.9,unitCost:12,stock:24,reservedStock:0,minimumStock:5,trackStock:true,active:true,imageUrl:null};
  await page.route("**/api/backend/**",route=>{
    const path=new URL(route.request().url()).pathname;
    const json=path.endsWith("/products")?[product]:path.endsWith("/customers")?[]:path.endsWith("/group")?{units:[]}:path.endsWith("/notifications")?{items:[]}:path.endsWith("/companies/current")?{id:"unit-demo",segment:"MARKET",defaultPayment:"PIX",maximumDiscount:10}:{};
    return route.fulfill({json});
  });
});
test("shared hierarchy, navigation and no horizontal overflow",async({page},info)=>{
  await page.goto("/dashboard");
  await expect(page.getByRole("heading",{name:"Bom dia, Marina."})).toBeVisible();
  const card=page.locator(".mangora-metric-card").first();
  await expect(card).toHaveCSS("border-radius","14px");
  await card.hover();
  await expect(card).toHaveCSS("transform","none");
  await expect(page.locator(".mangora-app")).toHaveCSS("background-color","rgb(244, 246, 243)");
  await expect(page.locator(".mangora-sidebar")).toHaveCSS("background-color","rgb(18, 61, 43)");
  if(info.project.name==="mobile") await page.getByRole("button",{name:"Abrir menu",exact:true}).first().click();
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Mostrar todos os módulos"})).toHaveCount(0);
  await page.getByRole("button",{name:"Catálogo",exact:true}).click();
  await expect(page.locator("aside").getByRole("link",{name:"Serviços",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Suprimentos",exact:true}).click();
  await expect(page.locator("aside").getByRole("link",{name:"Lotes & custo",exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath("dashboard.png"),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test("dialog geometry, invalid state, keyboard focus and restore",async({page},info)=>{
  await page.goto("/dashboard");
  const trigger=page.getByRole("button",{name:"Revisar formulário"});
  await trigger.click();
  const dialog=page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("border-radius","20px");
  const input=page.getByRole("textbox",{name:"Nome da unidade"});
  await expect(input).toHaveCSS("border-radius","10px");
  await page.getByRole("textbox",{name:"Contato"}).focus();
  await expect(page.getByRole("textbox",{name:"Contato"})).toHaveCSS("border-color","rgb(190, 52, 52)");
  await expect(page.getByRole("button",{name:"Salvar alterações"})).toHaveCSS("color","rgb(255, 255, 255)");
  await expect(page.getByRole("button",{name:"Indisponível"})).toBeDisabled();
  await page.screenshot({path:info.outputPath("dialog.png"),fullPage:true});
  await page.keyboard.press("Escape"); await expect(dialog).not.toBeVisible(); await expect(trigger).toBeFocused();
});
test("product list, details and destructive confirmation preserve semantic colors",async({page},info)=>{
  await page.goto("/produtos");
  await expect(page.getByText("Café da Vila",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Excluir produto Café da Vila"}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("background-color","rgb(255, 255, 255)");
  const remove=dialog.getByRole("button",{name:"Excluir",exact:true});
  expect(await remove.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe("rgb(197, 78, 19)");
  await page.screenshot({path:info.outputPath("products-dialog.png"),fullPage:true});
  await dialog.getByRole("button",{name:"Cancelar"}).click();
  await expect(dialog).not.toBeVisible();
});
test("PDV themes and reduced motion remain usable",async({page},info)=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/pdv");
  await expect(page.locator(".mangora-pdv")).toBeVisible();
  await expect(page.getByText("Café da Vila",{exact:true}).first()).toBeVisible();
  await expect(page.locator(".mangora-pdv")).toHaveCSS("background-color","rgb(20, 22, 27)");
  await page.screenshot({path:info.outputPath("pdv.png"),fullPage:true});
  for (const [name,color] of [["Claro","rgb(241, 239, 232)"],["Verde","rgb(10, 36, 24)"]] as const) {
    await page.getByRole("button",{name:"Mudar tema"}).click();
    await page.getByRole("menuitemradio",{name,exact:true}).click();
    await expect(page.locator(".mangora-pdv")).toHaveCSS("background-color",color);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
