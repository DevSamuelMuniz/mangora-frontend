import { compositionLines } from "@/lib/pizza-builder";
import type { FulfillmentMethod, Order } from "@/types/order";
import type { Sale } from "@/types/sale";
import type { KitchenPrintFormat } from "@/types/settings";

/**
 * Comanda de cozinha (lógica pura, testável): o que a cozinha precisa ler
 * de longe — destino bem grande (MESA 6 / DELIVERY / RETIRADA / BALCÃO),
 * número, horário, cliente, itens com composição e observação em destaque.
 * Nunca leva preço: cozinha não vê valor.
 */

export type KitchenTicketItem = {
  /** "2× Pizza" — quantidade e nome. */
  title: string;
  /** Composição legível: meio a meio, borda, adicionais, notas do item. */
  details: string[];
};

export type KitchenTicketData = {
  /** Chave de deduplicação da impressão automática (um pedido, uma comanda). */
  key: string;
  /** Destino em destaque, já em caixa alta: "MESA 6", "DELIVERY"... */
  destination: string;
  /** "Pedido #12" ou "Venda #34". */
  orderLabel: string;
  /** Horário legível do lançamento. */
  timeLabel: string;
  customerName: string | null;
  items: KitchenTicketItem[];
  notes: string | null;
};

export const KITCHEN_PRINT_FORMATS: { value: KitchenPrintFormat; label: string; hint: string }[] = [
  { value: "THERMAL_80", label: "Térmica 80mm", hint: "Bobina de impressora de cozinha/caixa" },
  { value: "A4", label: "Folha A4", hint: "Impressora comum, fonte maior" },
];

/** "Mesa 6" / "6" / "Varanda 2" -> destino grande da comanda. */
export function tableDestination(name: string | null | undefined): string {
  const clean = (name ?? "").trim();
  if (!clean) return "MESA";
  if (/^mesa\b/i.test(clean)) return clean.toUpperCase();
  if (/^\d+$/.test(clean)) return `MESA ${clean}`;
  return clean.toUpperCase();
}

/** Nome para cliente/comanda quando a mesa se chama só pelo número. */
export function tableDisplayName(name: string): string {
  const clean = name.trim();
  return /^\d+$/.test(clean) ? `Mesa ${clean}` : clean;
}

export function destinationForFulfillment(
  fulfillment: FulfillmentMethod,
  tableName?: string | null,
): string {
  if (fulfillment === "ON_SITE") return tableDestination(tableName);
  if (fulfillment === "DELIVERY") return "DELIVERY";
  if (fulfillment === "PICKUP") return "RETIRADA";
  return "BALCÃO";
}

/** Horário do lançamento em pt-BR (ex.: "16/12 19:42"); inválido vira "". */
export function ticketTimeLabel(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

type TicketItemSource = {
  quantity: number;
  productName: string;
  composition?: Order["items"][number]["composition"];
};

function ticketItems(items: TicketItemSource[]): KitchenTicketItem[] {
  return items.map((item) => ({
    title: `${item.quantity}× ${item.productName}`,
    details: item.composition ? compositionLines(item.composition) : [],
  }));
}

/** Comanda de um pedido (mesa, delivery, retirada ou balcão). Sem preço. */
export function ticketFromOrder(order: Order): KitchenTicketData {
  return {
    key: `order:${order.id}`,
    destination: destinationForFulfillment(order.fulfillment, order.table?.name ?? order.tableLabel),
    orderLabel: `Pedido #${order.number}`,
    timeLabel: ticketTimeLabel(order.createdAt),
    customerName: order.customerName?.trim() || null,
    items: ticketItems(order.items),
    notes: order.notes?.trim() || null,
  };
}

/**
 * Comanda de uma venda direta do PDV (balcão/retirada/delivery sem mesa):
 * o destino vem do atendimento escolhido na tela, a observação idem.
 */
export function ticketFromSale(
  sale: Sale,
  destination: string,
  notes?: string | null,
): KitchenTicketData {
  return {
    key: `sale:${sale.id}`,
    destination: destination.trim().toUpperCase() || "BALCÃO",
    orderLabel: `Venda #${sale.number}`,
    timeLabel: ticketTimeLabel(sale.createdAt),
    customerName: sale.customerName?.trim() || null,
    items: ticketItems(sale.items),
    notes: notes?.trim() || sale.notes?.trim() || null,
  };
}
