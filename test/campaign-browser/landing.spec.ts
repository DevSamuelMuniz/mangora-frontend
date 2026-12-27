import { test, expect } from "@playwright/test";
test.beforeEach(async ({ request }) => { await request.get("http://127.0.0.1:4181/test/state?active=false"); });

test("institutional landing preserves content and has no horizontal overflow at all requested widths", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sua planilha não.");
  await expect(page.locator(".lp2-campaign-banner")).toHaveCount(0);
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `overflow at ${width}`).toBe(true);
    if ([390, 1440].includes(width)) await page.screenshot({ path: `test-results/landing-v2-${width}.png`, fullPage: true });
  }
  expect(await page.locator(".lp2-hero__product img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".lp2-plans article")).toHaveCount(4);
  await expect(page.getByRole("link", { name: /Conversar sobre Enterprise/ })).toHaveAttribute("href", /wa.me/);
  await expect(page.locator('a[href="https://www.instagram.com/sistemamangora"]')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https:\/\/www\.mangora\.com\.br\/?$/);
  expect(errors).toEqual([]);
});

test("mobile navigation, six-module demonstration and FAQ work with keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/");
  const menu = page.locator(".lp2-mobile-menu summary"); await menu.focus(); await page.keyboard.press("Enter");
  await expect(page.locator(".lp2-mobile-menu")).toHaveAttribute("open", "");
  await page.keyboard.press("Escape"); await expect(menu).toBeFocused();
  await menu.click(); await page.locator('.lp2-mobile-menu a[href="#planos"]').click();
  await expect(page.locator(".lp2-mobile-menu")).not.toHaveAttribute("open");
  const tabs = page.locator(".lp2-demo__tabs button"); await expect(tabs).toHaveCount(6);
  for (let index = 0; index < 6; index++) { await tabs.nth(index).focus(); await page.keyboard.press("Space"); await expect(tabs.nth(index)).toHaveAttribute("aria-pressed", "true"); }
  await expect(page.locator(".lp2-demo__panel")).toContainText("Cliente de exemplo A");
  const question = page.locator("#duvidas summary").first(); await question.focus(); await page.keyboard.press("Enter");
  await expect(page.locator("#duvidas details").first()).toHaveAttribute("open", "");
  await expect(page.locator("#duvidas details").first()).toContainText("sem cobrança automática");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".lp2-demo__tabs button")!).transitionDuration)).toBe("0s");
});

test("campaign adapts banner, hero, eligible prices and closing, then disappears on expiry", async ({ page, request }) => {
  await request.get("http://127.0.0.1:4181/test/state?active=true"); await page.goto("/");
  await expect(page.locator(".lp2-campaign-banner")).toContainText("50% OFF");
  await expect(page.locator(".lp2-hero__offer")).toContainText("3 meses");
  await expect(page.locator(".campaign-price")).toHaveCount(3);
  await expect(page.locator(".campaign-price").first()).toContainText("30,00");
  await expect(page.locator(".lp2-closing__offer")).toContainText("50% OFF");
  await request.get("http://127.0.0.1:4181/test/state?active=false"); await page.reload();
  await expect(page.locator(".lp2-campaign-banner,.lp2-hero__offer,.campaign-price,.lp2-closing__offer")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).not.toContainText("metade");
});

test("regional prices, locale controls, signup links and provider outage remain functional", async ({ page, request }) => {
  await page.goto("/"); await expect(page.locator(".lp2-plan__price").nth(1)).toContainText("R$");
  await page.locator('#planos select[aria-label="País ou região de preços"]').selectOption("US");
  await expect(page.locator(".lp2-plan__price").nth(1)).toContainText("US$");
  await expect(page.locator(".lp2-language select").first()).toHaveValue("pt-BR");
  for (const link of await page.locator('.lp2-header__cta,.lp2-hero .lp2-text-link,.lp2-plan .lp2-button').all()) await expect(link).toHaveAttribute("href", "/cadastro");
  await page.locator(".lp2-language select").first().selectOption("en-US");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your spreadsheet didn't.");
  await page.goto("/login"); await expect(page.locator("form")).toBeVisible();
  await page.goto("/cadastro"); await expect(page.locator("form")).toBeVisible();
  await page.context().clearCookies();
  await request.get("http://127.0.0.1:4181/test/state?unavailable=true"); await page.reload();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sua planilha não.");
  await expect(page.locator(".lp2-campaign-banner")).toHaveCount(0);
});

test("conversion events fire once per click and demo selection", async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { events: unknown[] }).events = []; window.gtag = (...args: unknown[]) => (window as unknown as { events: unknown[] }).events.push(args); });
  await page.goto("/");
  await page.locator('.lp2-header__cta').click({ modifiers: ["Control"] });
  await page.locator(".lp2-demo__tabs button").nth(1).click(); await page.locator(".lp2-demo__tabs button").nth(1).click();
  const events = await page.evaluate(() => (window as unknown as { events: unknown[][] }).events);
  expect(events.filter(event => event[1] === "signup_cta_clicked")).toHaveLength(1);
  expect(events.filter(event => event[1] === "product_demo_viewed")).toHaveLength(1);
});


test("saved layout compositions remain selectable", async ({ page, request }) => {
  for (const theme of ["standard", "showcase", "editorial", "black-friday"]) {
    await request.get(`http://127.0.0.1:4181/test/state?active=true&theme=${theme}`);
    await page.goto("/");
    await expect(page.locator(`.lp2[data-layout="${theme}"]`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator(".lp2-campaign-banner")).toBeVisible();
    await expect(page.locator("#inicio .lp2-actions .lp2-button")).toHaveAttribute("href", "#planos");
    await expect(page.locator("#inicio .lp2-actions .lp2-text-link")).toHaveAttribute("href", "/cadastro");
  }
});

test("Christmas presents the real 25% offer, stays responsive and expires safely", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await request.get("http://127.0.0.1:4181/test/state?active=true&theme=christmas");
  await page.goto("/");
  await expect(page.locator('.lp2[data-layout="christmas"]')).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Neste Natal, o presente é para o seu negócio.");
  await expect(page.locator(".xmas-banner")).toContainText("25% de desconto por 3 meses");
  await expect(page.locator(".campaign-price")).toHaveCount(3);
  for (const [index, amount] of ["45,00", "96,75", "186,75"].entries()) {
    await expect(page.locator(".campaign-price").nth(index)).toContainText(amount);
    await expect(page.locator(".campaign-price").nth(index)).toContainText("25% OFF");
  }
  const productImage = page.locator("#recursos img");
  await productImage.scrollIntoViewIfNeeded();
  await expect(productImage).toHaveJSProperty("complete", true);
  expect(await productImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Christmas overflow at ${width}`).toBe(true);
    if ([390, 1440].includes(width)) await page.screenshot({ path: `test-results/christmas-${width}.png`, fullPage: true });
    if (width === 1440) await page.screenshot({ path: "test-results/christmas-hero.png" });
  }
  const offerQuestion = page.locator("#duvidas summary").first();
  await offerQuestion.focus(); await page.keyboard.press("Enter");
  await expect(page.locator("#duvidas details").first()).toContainText("volta o preço regular");
  await expect(page.locator(".xmas-primary")).toHaveAttribute("href", "#planos");
  await expect(page.locator("#inicio .lp2-text-link")).toHaveAttribute("href", "/cadastro");
  await expect(page.locator("#inicio .lp2-text-link")).toHaveText("Começar grátis");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.locator(".lp2-button").first().evaluate(element => getComputedStyle(element).transitionDuration)).toBe("0s");
  await request.get("http://127.0.0.1:4181/test/state?active=false&theme=christmas");
  await page.reload();
  await expect(page.locator(".lp2-christmas,.xmas-banner,.campaign-price")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sua planilha não.");
  expect(errors).toEqual([]);
});

test("New Year presents the real 20% offer in beige/champagne, with no Christmas text, and expires safely", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await request.get("http://127.0.0.1:4181/test/state?active=true&theme=new-year");
  await page.goto("/");
  await expect(page.locator('.lp2[data-layout="new-year"]')).toBeVisible();
  await expect(page.locator(".lp2-new-year")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Comece o ano com o negócio em ordem.");
  await expect(page.locator(".ny-banner")).toContainText("20% de desconto em todos os planos pagos por 3 meses");
  await expect(page.locator(".ny-hero__offer")).toContainText("20% OFF");
  await expect(page.locator("body")).not.toContainText(/Natal|presente de Natal/i);
  await expect(page.locator(".campaign-price")).toHaveCount(3);
  for (const [index, amount] of ["48,00", "103,20", "199,20"].entries()) {
    await expect(page.locator(".campaign-price").nth(index)).toContainText(amount);
    await expect(page.locator(".campaign-price").nth(index)).toContainText("20% OFF");
  }
  await expect(page.locator("#planos")).toContainText("Sem link público de pedido/orçamento e sem WhatsApp");
  const productImage = page.locator(".ny-hero__product img");
  await expect(productImage).toHaveJSProperty("complete", true);
  expect(await productImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `New Year overflow at ${width}`).toBe(true);
    if ([390, 1440].includes(width)) await page.screenshot({ path: `test-results/new-year-${width}.png`, fullPage: true });
    if (width === 1440) await page.screenshot({ path: "test-results/new-year-hero.png" });
  }
  const offerQuestion = page.locator("#duvidas summary").first();
  await offerQuestion.focus(); await page.keyboard.press("Enter");
  await expect(page.locator("#duvidas details").first()).toContainText("volta o preço regular");
  await expect(page.locator(".ny-primary")).toHaveAttribute("href", "/cadastro");
  await expect(page.locator("#inicio .lp2-text-link")).toHaveAttribute("href", "#planos");
  await request.get("http://127.0.0.1:4181/test/state?active=false&theme=new-year");
  await page.reload();
  await expect(page.locator(".lp2-new-year,.ny-banner,.campaign-price")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sua planilha não.");
  expect(errors).toEqual([]);
});
