import { itemCompositionLines } from "@/lib/item-builder";
import type { Order, OrderStatus } from "@/types/order";

/**
 * Cozinha/KDS: fila de produção sobre o status que o pedido já tem
 * (NEW → PREPARING → READY). Concluído/cancelado sai da fila.
 * A cozinha não vê preço: a comanda mostra item, composição e observação.
 */

export const KITCHEN_COLUMNS: { status: OrderStatus; label: string; action: string | null }[] = [
  { status: "NEW", label: "Novos", action: "Começar preparo" },
  { status: "PREPARING", label: "Em preparo", action: "Marcar pronto" },
  { status: "READY", label: "Prontos", action: null },
];

/** Próximo status de produção, ou null quando a cozinha terminou. */
export function nextKitchenStatus(status: OrderStatus): OrderStatus | null {
  if (status === "NEW") return "PREPARING";
  if (status === "PREPARING") return "READY";
  return null;
}

/** Agrupa a fila nas três colunas, mantendo a ordem de chegada da API. */
export function groupKitchenQueue(orders: Order[]): Record<string, Order[]> {
  const groups: Record<string, Order[]> = { NEW: [], PREPARING: [], READY: [] };
  for (const order of orders) {
    if (order.status in groups) groups[order.status].push(order);
  }
  return groups;
}

/** Minutos esperando desde a criação (nunca negativo). */
export function waitingMinutes(order: Order, now: Date): number {
  const created = new Date(order.createdAt).getTime();
  if (Number.isNaN(created)) return 0;
  return Math.max(0, Math.floor((now.getTime() - created) / 60_000));
}

/** Atraso visual: 20+ min em produção pede atenção da cozinha. */
export function isKitchenLate(order: Order, now: Date): boolean {
  return order.status !== "READY" && waitingMinutes(order, now) >= 20;
}

/** Linhas da comanda de um item: quantidade, nome e composição legível. */
export function kitchenItemLines(order: Order): string[][] {
  return order.items.map((item) => {
    const lines = [`${item.quantity}× ${item.productName}`];
    if (item.composition) lines.push(...itemCompositionLines(item.composition));
    return lines;
  });
}
