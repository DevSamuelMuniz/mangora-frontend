import type { Order, OrderStatus } from "@/types/order";
import type { ScheduledOrder, ScheduledOrderStatus } from "@/types/scheduled-order";
import { brazilDateKey } from "@/lib/timezone";

export const kanbanStages = ["approval", "accepted", "production", "ready", "completed"] as const;
export type KanbanStage = typeof kanbanStages[number];
export type KanbanCard = { kind: "order"; data: Order } | { kind: "scheduled"; data: ScheduledOrder };
export type KanbanMove = { kind: "order"; status: OrderStatus } | { kind: "scheduled"; status: ScheduledOrderStatus; confirmReceipt?: boolean } | { kind: "settlement" };

const regularStages: Partial<Record<OrderStatus, KanbanStage>> = {
  NEW: "accepted", PREPARING: "production", READY: "ready", COMPLETED: "completed",
};
const scheduledStages: Partial<Record<ScheduledOrderStatus, KanbanStage>> = {
  QUOTE: "approval", CONFIRMED: "accepted", IN_PRODUCTION: "production", READY: "ready", DELIVERED: "completed",
};

export const cardKey = (card: KanbanCard) => card.kind + ":" + card.data.id;
export const cardStage = (card: KanbanCard) => card.kind === "order" ? regularStages[card.data.status] : scheduledStages[card.data.status];
export const cardDate = (card: KanbanCard) => card.kind === "order" ? card.data.scheduledAt : card.data.scheduledFor;

/** Do not fabricate an approval for ordinary orders or a delivery for completed sales.
 * The backend only allows two order status PATCH transitions; finishing goes through the PDV.
 * Scheduled orders update financial records on delivery; that move requires explicit confirmation. */
export function getKanbanMove(card: KanbanCard, target: KanbanStage): KanbanMove | null {
  if (card.kind === "order") {
    if (card.data.status === "NEW" && target === "production") return { kind: "order", status: "PREPARING" };
    if (card.data.status === "PREPARING" && target === "ready") return { kind: "order", status: "READY" };
    if (card.data.status === "READY" && target === "completed") return { kind: "settlement" };
    return null;
  }
  // Personalized cake/service quotes require a deliberate value/availability
  // review in Encomendas before accepting, never an automatic kitchen command.
  if (card.data.status==="QUOTE" && (card.data.needsHumanConversation||card.data.priceReviewPending)) return null;
  const next: Partial<Record<ScheduledOrderStatus, { target: KanbanStage; status: ScheduledOrderStatus }>> = {
    QUOTE: { target: "accepted", status: "CONFIRMED" },
    CONFIRMED: { target: "production", status: "IN_PRODUCTION" },
    IN_PRODUCTION: { target: "ready", status: "READY" },
    READY: { target: "completed", status: "DELIVERED" },
  };
  const move = next[card.data.status];
  return move?.target === target
    ? { kind: "scheduled", status: move.status, ...(move.status === "DELIVERED" ? { confirmReceipt: true } : {}) }
    : null;
}

/** The visual board may jump forward, but every real status transition still runs in order. */
export function getKanbanPath(card: KanbanCard, target: KanbanStage): KanbanMove[] {
  const start = cardStage(card);
  if (!start || kanbanStages.indexOf(target) <= kanbanStages.indexOf(start)) return [];
  const path: KanbanMove[] = [];
  let current = card;
  for (const stage of kanbanStages.slice(kanbanStages.indexOf(start) + 1, kanbanStages.indexOf(target) + 1)) {
    const move = getKanbanMove(current, stage);
    if (!move) return [];
    path.push(move);
    if (move.kind !== "settlement") current = applyKanbanMove(current, move);
  }
  return path;
}

export function applyKanbanMove(card: KanbanCard, move: KanbanMove): KanbanCard {
  if (card.kind === "order" && move.kind === "order") return { kind: "order", data: { ...card.data, status: move.status } };
  if (card.kind === "scheduled" && move.kind === "scheduled") return { kind: "scheduled", data: { ...card.data, status: move.status } };
  return card; // A settlement is not a status update or proof of payment.
}

export function projectKanbanCard(card: KanbanCard, target: KanbanStage): KanbanCard {
  return getKanbanPath(card, target).reduce(applyKanbanMove, card);
}

export function filterKanbanCards(cards: KanbanCard[], search: string, mode: "active" | "today" | "all", kind: "all" | KanbanCard["kind"], today = brazilDateKey()) {
  const query = search.trim().toLocaleLowerCase();
  return cards.filter(card => {
    const stage = cardStage(card);
    if (!stage || (kind !== "all" && card.kind !== kind)) return false;
    const scheduledDay = brazilDateKey(cardDate(card));
    const completedDay = card.kind === "order" && card.data.completedAt ? brazilDateKey(card.data.completedAt) : scheduledDay;
    if (mode === "today" && scheduledDay !== today && !(stage === "completed" && completedDay === today)) return false;
    if (mode === "active" && stage === "completed" && completedDay !== today) return false;
    const items = card.kind === "order" ? card.data.items.map(item => item.productName) : card.data.items.map(item => item.description);
    const table = card.kind === "order" ? card.data.tableLabel ?? "" : "";
    return !query || [card.data.code, card.data.customerName, table, ...items].join(" ").toLocaleLowerCase().includes(query);
  }).sort((a, b) => new Date(cardDate(a)).valueOf() - new Date(cardDate(b)).valueOf());
}
