import type { MarketingPlan } from "@/lib/plans";
import type { Locale } from "@/i18n/config";

/** Translate the existing catalog; numbers and plan entitlements remain catalog-owned. */
export function planPresentation(plan: MarketingPlan, locale: Locale) {
  if (locale.startsWith("pt")) return plan;
  const es = locale === "es-ES";
  const descriptions = es ? ["Para empezar a organizar, sin pagar nada.", "Para el negocio de una tienda con equipo pequeño.", "Para quien tiene más gente y más de una tienda.", "Para equipos mayores y hasta cinco tiendas."] : ["Start organizing without paying anything.", "For a one-store business with a small team.", "For more people and more than one store.", "For larger teams and up to five stores."];
  const exact: Record<string, string> = es ? {
    "7 dias de Start grátis ao criar a conta, sem cartão": "7 días de Start gratis al crear la cuenta, sin tarjeta", "Módulos do seu segmento: PDV, pedidos, estoque, financeiro, clientes e relatórios": "Módulos de tu segmento: punto de venta, pedidos, inventario, finanzas, clientes e informes", "Restaurante: montador de pizza, delivery/mesa e cozinha (KDS)": "Restaurante: armador de pizza, delivery/mesa y cocina (KDS)",
  } : {
    "7 dias de Start grátis ao criar a conta, sem cartão": "7 days of Start free when you create your account, no card", "Módulos do seu segmento: PDV, pedidos, estoque, financeiro, clientes e relatórios": "Your segment modules: POS, orders, stock, finance, customers and reports", "Restaurante: montador de pizza, delivery/mesa e cozinha (KDS)": "Restaurant: pizza builder, delivery/table and kitchen (KDS)",
  };
  return { ...plan, description: descriptions[["free", "start", "business", "premium"].indexOf(plan.id)], features: plan.features.map(text => exact[text] ?? text
    .replace(/^(\d+) donos? e (\d+) funcionários$/, es ? "$1 propietarios y $2 empleados" : "$1 owners and $2 employees")
    .replace(/^Até (\d+) lojas, R\$ (\d+)\/mês por loja$/, es ? "Hasta $1 tiendas, R$ $2/mes por tienda" : "Up to $1 stores, R$ $2/month per store")
    .replace(/^Até (\d+) lojas$/, es ? "Hasta $1 tiendas" : "Up to $1 stores")
    .replace(/^(\d+) loja$/, es ? "$1 tienda" : "$1 store")) };
}
