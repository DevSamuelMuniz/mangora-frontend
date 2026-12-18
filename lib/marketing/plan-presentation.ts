import type { MarketingPlan } from "@/lib/plans";
import type { SubscriptionPlan } from "@/types/subscription";
import type { Locale } from "@/i18n/config";

/** Translate the existing catalog; numbers and plan entitlements remain catalog-owned. */
export function planPresentation<T extends MarketingPlan | SubscriptionPlan>(plan: T, locale: Locale): T {
  if (locale.startsWith("pt")) return plan;
  const es = locale === "es-ES";
  const descriptions = es ? ["Para el negocio de una tienda con equipo pequeño.", "Para quien tiene más gente y más de una tienda.", "Para equipos mayores y hasta cinco tiendas.", "Una solución personalizada para grandes operaciones."] : ["For a one-store business with a small team.", "For more people and more than one store.", "For larger teams and up to five stores.", "A tailored solution for large operations."];
  const exact: Record<string, string> = es ? {
    "7 dias grátis sem cartão": "7 días gratis sin tarjeta", "PDV e vendas no balcão, com caixa do dia": "Punto de venta y ventas en mostrador, con caja del día", "Pedidos e acompanhamento da operação": "Pedidos y seguimiento de la operación", "Produtos ou serviços, categorias e estoque": "Productos o servicios, categorías e inventario", "Clientes com histórico de compras": "Clientes con historial de compras", "Financeiro e relatórios do negócio": "Finanzas e informes del negocio", "Compras, fornecedores e etiquetas, conforme o segmento": "Compras, proveedores y etiquetas, según el segmento", "Restaurante: montador de itens (pizza, hambúrguer, sushi, almoço), delivery/mesa e cozinha (KDS)": "Restaurante: armador de ítems (pizza, hamburguesa, sushi, almuerzo), delivery/mesa y cocina (KDS)", "Salão: serviços e profissionais; assistência: peças e técnicos": "Salón: servicios y profesionales; asistencia: piezas y técnicos", "Loja: etiquetas e transferências; mercado: PDV rápido": "Tienda: etiquetas y transferencias; mercado: punto de venta rápido", "Donos, funcionários e lojas a combinar": "Propietarios, empleados y tiendas a acordar", "Condições combinadas com a equipe comercial": "Condiciones acordadas con el equipo comercial",
  } : {
    "7 dias grátis sem cartão": "7 days free, no card", "PDV e vendas no balcão, com caixa do dia": "POS and counter sales, with daily cash register", "Pedidos e acompanhamento da operação": "Orders and operations tracking", "Produtos ou serviços, categorias e estoque": "Products or services, categories and stock", "Clientes com histórico de compras": "Customers with purchase history", "Financeiro e relatórios do negócio": "Finance and business reports", "Compras, fornecedores e etiquetas, conforme o segmento": "Purchases, suppliers and labels, depending on segment", "Restaurante: montador de itens (pizza, hambúrguer, sushi, almoço), delivery/mesa e cozinha (KDS)": "Restaurant: item builder (pizza, burger, sushi, lunch), delivery/table and kitchen (KDS)", "Salão: serviços e profissionais; assistência: peças e técnicos": "Salon: services and professionals; repair: parts and technicians", "Loja: etiquetas e transferências; mercado: PDV rápido": "Store: labels and transfers; market: fast POS", "Donos, funcionários e lojas a combinar": "Owners, employees and stores to agree", "Condições combinadas com a equipe comercial": "Terms agreed with the sales team",
  };
  return { ...plan, description: descriptions[["start", "business", "premium", "enterprise"].indexOf(plan.id)], features: plan.features.map(text => exact[text] ?? text
    .replace(/^(\d+) donos? e (\d+) funcionários$/, es ? "$1 propietarios y $2 empleados" : "$1 owners and $2 employees")
    .replace(/^Até (\d+) lojas, R\$ (\d+)\/mês por loja$/, es ? "Hasta $1 tiendas, R$ $2/mes por tienda" : "Up to $1 stores, R$ $2/month per store")
    .replace(/^Até (\d+) lojas$/, es ? "Hasta $1 tiendas" : "Up to $1 stores")
    .replace(/^(\d+) loja$/, es ? "$1 tienda" : "$1 store")) };
}
