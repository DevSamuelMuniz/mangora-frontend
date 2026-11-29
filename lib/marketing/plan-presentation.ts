import type { MarketingPlan } from "@/lib/plans";
import type { Locale } from "@/i18n/config";

/** Translate the existing catalog; numbers and plan entitlements remain catalog-owned. */
export function planPresentation(plan: MarketingPlan, locale: Locale) {
  if (locale.startsWith("pt")) return plan;
  const es = locale === "es-ES";
  const descriptions = es ? ["Lo esencial para organizar tu negocio, con una prueba de Start de 7 días.", "Lo esencial para organizar tu pequeño negocio.", "Más control para una operación en crecimiento.", "Automatización y escala para operaciones mayores."] : ["The essentials to organize your business, with a 7-day Start trial.", "The essentials to organize your small business.", "More control for a growing operation.", "Automation and scale for larger operations."];
  const exact: Record<string, string> = es ? {
    "Tudo do Start por 7 dias": "Todo Start durante 7 días", "Clientes, produtos e serviços": "Clientes, productos y servicios", "Vendas, pedidos e estoque básico": "Ventas, pedidos e inventario básico", "Financeiro e relatórios essenciais": "Finanzas e informes esenciales", "Suporte padrão": "Soporte estándar", "PDV e controle de caixa": "Punto de venta y control de caja", "Contas a pagar e a receber": "Cuentas por pagar y cobrar", "Estoque avançado e relatórios completos": "Inventario avanzado e informes completos", "Múltiplos módulos específicos": "Módulos específicos", "WhatsApp, QR Code e fidelidade": "WhatsApp, QR y fidelización", "API e domínio personalizado": "API y dominio personalizado", "Suporte prioritário": "Soporte prioritario",
  } : {
    "Tudo do Start por 7 dias": "All Start features for 7 days", "Clientes, produtos e serviços": "Customers, products and services", "Vendas, pedidos e estoque básico": "Sales, orders and basic stock", "Financeiro e relatórios essenciais": "Essential finances and reports", "Suporte padrão": "Standard support", "PDV e controle de caixa": "Point of sale and cash register", "Contas a pagar e a receber": "Accounts payable and receivable", "Estoque avançado e relatórios completos": "Advanced stock and complete reports", "Múltiplos módulos específicos": "Specialized modules", "WhatsApp, QR Code e fidelidade": "WhatsApp, QR code and loyalty", "API e domínio personalizado": "API and custom domain", "Suporte prioritário": "Priority support",
  };
  return { ...plan, description: descriptions[["free", "start", "business", "premium"].indexOf(plan.id)], features: plan.features.map(text => exact[text] ?? text
    .replace(/^Tudo do plano (.+)$/, es ? "Todo el plan $1" : "All $1 features")
    .replace(/^(\d+) donos? e (\d+) funcionários$/, es ? "$1 propietarios y $2 empleados" : "$1 owners and $2 employees")
    .replace(/^Até (\d+) lojas$/, es ? "Hasta $1 tiendas" : "Up to $1 stores")
    .replace(/^(\d+) loja$/, es ? "$1 tienda" : "$1 store")) };
}
