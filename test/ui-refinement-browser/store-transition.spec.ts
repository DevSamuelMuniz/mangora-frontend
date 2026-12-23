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
