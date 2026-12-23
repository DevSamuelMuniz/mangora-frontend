import type {
  ScheduledOrder,
  ScheduledOrderAgendaDay,
  ScheduledOrderStatus,
} from "@/types/scheduled-order";

/**
 * Lógica pura das encomendas/pedidos programados: restante, fluxo de
 * status, janelas hoje/amanhã/semana, agrupamento por dia, capacidade e
 * mensagem manual de WhatsApp (wa.me — sem integração nem automação).
 */

export const SCHEDULED_ORDER_STATUSES: ScheduledOrderStatus[] = [
  "QUOTE",
  "CONFIRMED",
  "IN_PRODUCTION",
  "READY",
  "DELIVERED",
  "CANCELLED",
];

/** Próximo passo do fluxo; null = fim (entregue/cancelado). */
export function nextScheduledOrderStatus(
  status: ScheduledOrderStatus,
): ScheduledOrderStatus | null {
  switch (status) {
    case "QUOTE":
      return "CONFIRMED";
    case "CONFIRMED":
      return "IN_PRODUCTION";
    case "IN_PRODUCTION":
      return "READY";
    case "READY":
      return "DELIVERED";
    default:
      return null;
  }
}

function cents(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100);
}

/** Total dos itens (quantidade × preço), em reais com 2 casas. */
export function scheduledItemsTotal(
  items: { quantity: number; unitPrice: number }[],
): number {
  return items.reduce((sum, item) => sum + cents(item.quantity * item.unitPrice), 0) / 100;
}

/** Quote review uses the backend contract: sum all line amounts, then round once. */
export function quoteItemsTotal(items: {quantity:number;unitPrice:number}[]): number {
  const raw = items.reduce((sum,item)=>sum+item.quantity*item.unitPrice,0);
  return Math.round((raw+Number.EPSILON)*100)/100;
}

/** Restante a pagar = total − sinal, nunca negativo. */
export function scheduledBalance(total: number, depositPaid: number): number {
  return Math.max(0, cents(total) - cents(depositPaid)) / 100;
}

export type ScheduledRangeKey = "today" | "tomorrow" | "week";

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Janela [from, to) da aba, no fuso local da loja/navegador. */
export function scheduledRange(
  key: ScheduledRangeKey,
  now: Date = new Date(),
): { from: Date; to: Date } {
  const today = startOfDay(now);
  if (key === "today") return { from: today, to: addDays(today, 1) };
  if (key === "tomorrow") return { from: addDays(today, 1), to: addDays(today, 2) };
  return { from: today, to: addDays(today, 7) };
}

/** Chave de dia local "2026-12-18" (sem deslocar pelo fuso UTC). */
export function scheduledDayKey(iso: string | Date): string {
  if (typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const calendarDate = new Date(iso + "T00:00:00Z");
    return !Number.isNaN(calendarDate.getTime()) && calendarDate.toISOString().slice(0, 10) === iso ? iso : "";
  }
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Agrupa por dia (ordenado), contando só pedidos não cancelados para a
 * capacidade. Usado como fallback/organização sobre a agenda da API.
 */
export function groupScheduledOrdersByDay(
  orders: ScheduledOrder[],
  capacity: number | null = null,
): ScheduledOrderAgendaDay[] {
  const byDay = new Map<string, ScheduledOrder[]>();
  for (const order of [...orders].sort(
    (a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime(),
  )) {
    const key = scheduledDayKey(order.scheduledFor);
    if (!key) continue;
    byDay.set(key, [...(byDay.get(key) ?? []), order]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayOrders]) => {
      const count = dayOrders.filter((order) => order.status !== "CANCELLED").length;
      return {
        date,
        count,
        overloaded: capacity != null && capacity > 0 && count > capacity,
        orders: dayOrders,
      };
    });
}

/** Percentual da capacidade do dia (0–100, teto visual na barra). */
export function capacityPercent(count: number, capacity: number | null): number | null {
  if (capacity == null || capacity <= 0) return null;
  return Math.min(100, Math.round((count / capacity) * 100));
}

/** Telefone brasileiro para wa.me: só dígitos, com 55 na frente. */
export function whatsappDigits(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  return digits.startsWith("55") ? digits : `55${digits}`;
}

/** Link manual do WhatsApp com a mensagem pronta (editável antes de abrir). */
export function whatsappUrl(phone: string | null | undefined, message: string): string | null {
  const digits = whatsappDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export type WhatsappTemplateKey = "confirmation" | "balance" | "ready";

export type WhatsappTemplateData = {
  customerName: string;
  storeName?: string | null;
  /** Data/hora já formatada para leitura (ex.: "18/12 às 15:00"). */
  whenLabel: string;
  fulfillment: "DELIVERY" | "PICKUP" | "ON_SITE";
  totalLabel: string;
  depositLabel: string;
  balanceLabel: string;
  itemsLabel: string;
};

/**
 * Modelos de mensagem prontos para o dono revisar e editar no modal antes
 * de abrir o WhatsApp. É contato manual: o Mangora não envia nada sozinho.
 */
export function whatsappTemplate(
  key: WhatsappTemplateKey,
  data: WhatsappTemplateData,
): string {
  const firstName = data.customerName.trim().split(/\s+/)[0] || data.customerName;
  const store = data.storeName?.trim() ? ` aqui da ${data.storeName.trim()}` : "";
  const delivery = data.fulfillment === "DELIVERY" ? "entrega" : "retirada";
  if (key === "balance") {
    return `Olá, ${firstName}!${store ? ` É${store}.` : ""} Sobre sua encomenda para ${data.whenLabel} (${data.itemsLabel}): total de ${data.totalLabel}, sinal de ${data.depositLabel} já pago e restante de ${data.balanceLabel} para pagar na ${delivery}. Qualquer dúvida, me chama por aqui.`;
  }
  if (key === "ready") {
    return data.fulfillment === "DELIVERY"
      ? `Olá, ${firstName}!${store ? ` É${store}.` : ""} Sua encomenda (${data.itemsLabel}) está pronta e sai para entrega no horário combinado (${data.whenLabel}). Restante a pagar: ${data.balanceLabel}. Obrigado!`
      : `Olá, ${firstName}!${store ? ` É${store}.` : ""} Sua encomenda (${data.itemsLabel}) está pronta para retirada (${data.whenLabel}). Restante a pagar: ${data.balanceLabel}. Obrigado!`;
  }
  return `Olá, ${firstName}!${store ? ` É${store}.` : ""} Sua encomenda está confirmada para ${data.whenLabel} (${delivery}): ${data.itemsLabel}. Total de ${data.totalLabel}, sinal de ${data.depositLabel} e restante de ${data.balanceLabel}. Obrigado pela preferência!`;
}

/** "2× Bolo de cenoura, 1× Brigadeiro (cento)" para a mensagem. */
export function scheduledItemsLabel(
  items: { description: string; variation?: string | null; quantity: number }[],
): string {
  return items
    .map(
      (item) =>
        `${item.quantity}× ${item.description}${item.variation?.trim() ? ` (${item.variation.trim()})` : ""}`,
    )
    .join(", ");
}
