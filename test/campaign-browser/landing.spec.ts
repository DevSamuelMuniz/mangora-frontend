import { test, expect } from "@playwright/test";

test.setTimeout(60_000);

const fixture = "http://127.0.0.1:4181/test/state";
const layouts = ["standard", "showcase", "editorial", "black-friday", "christmas", "new-year"] as const;

for (const layout of layouts) {
  test(`${layout} preserves its design and the trial, demo and pricing flow`, async ({ page, request }) => {
    await request.get(`${fixture}?active=true&theme=${layout}`);
    await page.goto("/");
    await expect(page.locator(`main h1`)).toHaveCount(1);
    await expect(page.locator(`.lp2[data-layout="${layout}"]`)).toBeVisible();
    await expect(page.locator("#inicio .lp2-entry-actions a").first()).toHaveAttribute("href", "/cadastro");
    await expect(page.locator("#inicio .lp2-entry-actions a").last()).toHaveAttribute("href", "#por-dentro");
    await expect(page.locator("#inicio img")).toBeVisible();
    await expect(page.locator("#planos .lp2-plan")).toHaveCount(3);
    await expect(page.getByRole("link", { name: "Testar Business grátis" })).toHaveAttribute("href", "/cadastro?plan=business");
    const plans = page.locator("#planos .lp2-plan");
    for (const plan of await plans.all()) await expect(plan.locator("li")).toHaveCount(3);
    await expect(page.locator(".lp2-plan-comparison")).not.toHaveAttribute("open");

    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 840 });
      const metrics = await page.evaluate(() => {
        const cta = document.querySelector(".lp2-header__cta")!.getBoundingClientRect();
        const menu = document.querySelector(".lp2-mobile-menu summary")!.getBoundingClientRect();
        return { fits: document.documentElement.scrollWidth <= innerWidth, top: cta.top, gap: menu.left - cta.right };
      });
      expect(metrics.fits, `overflow on ${layout} at ${width}px`).toBe(true);
      if (width < 768) {
        expect(metrics.top).toBeGreaterThanOrEqual(0);
        expect(metrics.gap).toBeGreaterThanOrEqual(0);
      }
    }
  });
}

test("the guided demo updates stock and the register without sending a sale", async ({ page, request }) => {
  await request.get(`${fixture}?active=true&theme=new-year`);
  await page.goto("/");
  const writes: string[] = [];
  page.on("request", req => { if (req.method() === "POST" && req.url().includes("/sales")) writes.push(req.url()); });
  await page.getByRole("link", { name: "Ver o sistema funcionando" }).click();
  const demo = page.locator(".lp2-sale-demo");
  await expect(demo).toContainText("12 un.");
  await demo.getByRole("button", { name: "Simular uma venda" }).click();
  await expect(demo).toContainText("11 un.");
  await expect(demo).toContainText("148,00");
  await expect(demo).toContainText("Venda registrada. Estoque e caixa atualizados.");
  await demo.getByRole("button", { name: "Refazer demonstração" }).click();
  await expect(demo).toContainText("12 un.");
  expect(writes).toEqual([]);
  const comparison = page.locator(".lp2-plan-comparison");
  await comparison.getByText("Ver todos os recursos").click();
  await expect(comparison).toHaveAttribute("open", "");
});

test("localized marketing URLs respond behind an HTTPS-forwarding origin", async ({ request }) => {
  await request.get(`${fixture}?active=false`);
  for (const [path, lang] of [["/en", "en-US"], ["/es", "es-ES"], ["/pt", "pt-PT"], ["/en/sobre", "en-US"]]) {
    const response = await request.get(path, { headers: { "x-forwarded-proto": "https" } });
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain(`<html lang="${lang}"`);
    expect(body).toContain(`https://www.mangora.com.br${path}`);
  }
  const guide = await request.get("/en/guias", { maxRedirects: 0 });
  expect(guide.status()).toBe(308);
  expect(new URL(guide.headers().location, fixture).pathname).toBe("/guias");
});

test("inactive offers disappear and the trial remains available", async ({ page, request }) => {
  for (const theme of ["black-friday", "christmas", "new-year"]) {
    await request.get(`${fixture}?active=false&theme=${theme}`);
    await page.goto("/");
    await expect(page.locator(".lp2")).toHaveAttribute("data-layout", "standard");
    await expect(page.locator(".campaign-price")).toHaveCount(0);
    await expect(page.locator("#inicio a[href='/cadastro']")).toBeVisible();
  }
});

test("mobile menu and demo controls work with keyboard", async ({ page, request }) => {
  await request.get(`${fixture}?active=false`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".lp2-sale-demo button")).toBeEnabled({ timeout: 15_000 });
  const menu = page.locator(".lp2-mobile-menu summary");
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".lp2-mobile-menu")).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  const tabs = page.locator(".lp2-demo__tabs button");
  await expect(tabs).toHaveCount(6);
  for (const tab of await tabs.all()) {
    await tab.focus();
    await page.keyboard.press("Space");
    await expect(tab).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator(".lp2-demo__panel")).toContainText("Cliente de exemplo A");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await tabs.first().evaluate(el => getComputedStyle(el).transitionDuration)).toBe("0s");
});

test("campaign prices come from backend and falling back to the institutional page still works", async ({ request, page }) => {
  await request.get(`${fixture}?active=true&theme=new-year`);
  await page.goto("/");
  for (const [index, amount] of ["48,00", "103,20", "199,20"].entries()) {
    await expect(page.locator(".campaign-price").nth(index)).toContainText(amount, { timeout: 20_000 });
  }
  await request.get(`${fixture}?unavailable=true`);
  await page.reload();
  await expect(page.locator(".lp2")).toHaveAttribute("data-layout", "standard");
  await expect(page.locator(".campaign-price")).toHaveCount(0);
});
