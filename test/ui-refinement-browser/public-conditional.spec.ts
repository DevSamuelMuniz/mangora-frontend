import { expect,test } from "@playwright/test";
const productId="11111111-1111-4111-8111-111111111111";
test("kit simples reavalia perguntas quando cliente muda uma resposta",async({page}, info)=>{
  await page.route("**/api/backend/**",async route=>{
    expect(route.request().postDataJSON()).toMatchObject({items:[{itemId:"kit",unitPrice:45}],answers:{"q-topo":false},fulfillment:"PICKUP",scheduledFor:null});
    expect(route.request().postDataJSON().answers).not.toHaveProperty("q-frase");
    return route.fulfill({json:{code:"MNG-QA",total:45,depositAmount:0,remaining:45,status:"QUOTE"}});
  });
  await page.goto("/qa-public-order");
  await expect(page.getByRole("radio",{name:/Casamento/})).toHaveCount(0);
  await page.getByRole("listitem").filter({hasText:"Kit simples"}).getByRole("button",{name:"Quero este"}).click();
  await page.getByRole("button",{name:"Escolher entrega ou detalhes"}).click();
  await expect(page.getByLabel(/Quantidade de convidados/)).toHaveCount(0);
  await page.getByRole("radio",{name:"Sim"}).check();
  await page.getByLabel(/Frase do topo/).fill("Não enviar");
  await page.getByRole("radio",{name:"Não"}).check();
  await expect(page.getByLabel(/Frase do topo/)).toHaveCount(0);
  await page.screenshot({path:info.outputPath("kit-simples.png")});
  await page.getByRole("button",{name:"Continuar",exact:true}).click();
  await expect(page.getByRole("button",{name:"Retirada na loja"})).toBeVisible();
  await page.getByRole("button",{name:"Informar meus dados"}).click();
  await page.getByLabel("Seu nome").fill("Cliente QA");
  await page.getByLabel("Telefone / WhatsApp").fill("81900000000");
  await page.getByRole("button",{name:"Revisar pedido"}).click();
  await page.getByRole("button",{name:"Enviar pedido para a loja"}).click();
  await expect(page.getByRole("heading",{name:"Pedido enviado!"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("editor de link mantém salvar visível durante rolagem e após recolher",async({page},info)=>{
  let config:Record<string,unknown>={enabled:true};
  await page.route("**/api/backend/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith("/companies/current")){
      if(route.request().method()==="PATCH"){
        config=route.request().postDataJSON().publicOrderConfig;
        expect(config).toMatchObject({cakeDetailItemIds:[productId],scheduleMode:"OPTIONAL"});
      }
      return route.fulfill({json:{id:"demo",tradeName:"Confeitaria Demo",slug:"qa-demo",publicOrderConfig:config,segment:"RESTAURANT"}});
    }
    return route.fulfill({json:path.endsWith("/products")?[{id:productId,name:"Bolo casamento",category:"Bolos",itemType:"PRODUCT",active:true,sellableInPos:true}]:[]});
  });
  await page.goto("/qa-public-settings");
  await page.getByRole("button",{name:"Configurar link"}).click();
  const footer=page.getByLabel("Salvar configurações do link");
  await expect(footer).toBeVisible();
  await expect(footer).toHaveCSS("position","fixed");
  await page.getByRole("combobox",{name:"Modelo detalhado de confeitaria"}).selectOption("SELECTED");
  await page.getByRole("checkbox",{name:/Bolo casamento/}).check();
  await page.getByRole("combobox",{name:"Data e hora do pedido"}).selectOption("OPTIONAL");
  await expect(footer.getByRole("button",{name:"Salvar link público"})).toBeEnabled();
  const bounds=await footer.boundingBox();
  expect(bounds!.y+bounds!.height).toBeCloseTo(page.viewportSize()!.height,0);
  await page.screenshot({path:info.outputPath("save-bar.png")});
  await page.getByRole("button",{name:"Configurar link"}).click();
  await expect(footer.getByRole("button",{name:"Salvar link público"})).toBeVisible();
  await footer.getByRole("button",{name:"Salvar link público"}).click();
  await expect(page.getByText("Link público salvo.",{exact:true}).first()).toBeVisible();
});
