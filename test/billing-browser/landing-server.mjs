// Local, credential-free backend for the actual Next.js public landing page.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
let theme = "black-friday";
let active = true;
let unavailable = false;
const server = createServer((request, response) => {
  response.setHeader("Content-Type", "application/json");
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/test/state") {
    theme = url.searchParams.get("theme") ?? "black-friday";
    active = url.searchParams.get("active") !== "false";
    unavailable = url.searchParams.get("unavailable") === "true";
    return response.end("{}");
  }
  if (request.url === "/test/standard") { theme = "standard"; return response.end("{}"); }
  if (request.url?.startsWith("/test/layout/")) {
    const next = request.url.split("/").at(-1);
    if (!["standard", "showcase", "editorial", "black-friday", "christmas", "new-year"].includes(next)) { response.statusCode = 400; return response.end("{}"); }
    theme = next; return response.end("{}");
  }
  if (url.pathname === "/api/pricing") {
    const plan = url.searchParams.get("plan");
    const amount = ({ FREE: 0, START: 6000, BUSINESS: 12900, PREMIUM: 24900 })[plan] ?? 0;
    const country = request.headers["x-market-country"] ?? "BR";
    const currency = country === "US" ? "USD" : country === "PT" ? "EUR" : "BRL";
    return response.end(JSON.stringify({ planCode: plan, amount, locale: "pt-BR", currency, formatted: new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(amount / 100), promotion: active && amount ? { percent: theme === "christmas" ? 25 : theme === "new-year" ? 20 : 50, months: 3 } : null }));
  }
  if (unavailable) { response.statusCode = 503; return response.end("{}"); }
  response.end(JSON.stringify({ theme, campaignName: theme === "christmas" ? "Natal Mangora" : theme === "new-year" ? "Ano Novo Mangora" : "Black Friday Mangora", eligiblePlans: ["START", "BUSINESS", "PREMIUM"], promotionEnabled: active, promotionActive: active, headline: theme === "christmas" ? "Neste Natal, o presente é para o seu negócio." : theme === "new-year" ? "Comece o ano com o negócio em ordem." : "Sua loja no próximo nível. Pela metade do preço.", description: theme === "christmas" ? "Mais vendas no balcão. Menos correria na gestão. Reúna PDV, estoque e financeiro no Mangora e aproveite 25% de desconto por 3 meses." : theme === "new-year" ? "Vendas, estoque e financeiro em um só lugar. Aproveite 20% de desconto por 3 meses e comece o ano com a gestão em dia." : "PDV, estoque e financeiro juntos. Aproveite a Black Friday Mangora e organize sua loja com mais economia.", ctaLabel: theme === "christmas" ? "Quero meu presente de Natal" : theme === "new-year" ? "Quero começar o ano assim" : "Quero aproveitar", bannerText: theme === "new-year" ? "20% de desconto em todos os planos pagos por 3 meses" : undefined, discountPercent: theme === "christmas" ? 25 : theme === "new-year" ? 20 : 50, discountMonths: 3, startsAt: null, endsAt: null }));
});
server.listen(4181, "127.0.0.1");
const mode = process.env.MANGORA_CAMPAIGN_DEV === "1" ? ["dev", "--webpack"] : ["start"];
const next = spawn(process.execPath, ["--import", pathToFileURL(resolve("test/campaign-browser/fixture-fetch.mjs")).href, resolve("node_modules/next/dist/bin/next"), ...mode, "-p", "4182"], { stdio: "inherit", env: { ...process.env, API_URL: "https://mangora-fixture.invalid/api" }, windowsHide: true });
function stop() { next.kill(); server.close(); }
process.on("SIGINT", stop); process.on("SIGTERM", stop); next.on("exit", code => { server.close(); process.exit(code ?? 0); });
