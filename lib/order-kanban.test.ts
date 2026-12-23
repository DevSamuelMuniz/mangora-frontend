import { describe, expect, it } from "vitest";
import { cardKey, cardStage, filterKanbanCards, getKanbanMove, getKanbanPath, projectKanbanCard, type KanbanCard } from "./order-kanban";
import type { Order } from "@/types/order";
import type { ScheduledOrder } from "@/types/scheduled-order";

const regular = (status: Order["status"], extras: Partial<Order> = {}): KanbanCard => ({
  kind: "order",
  data: { id: "same", code: "PED-001", status, customerName: "João", scheduledAt: "2026-12-22T14:00:00-03:00",
    fulfillment: "PICKUP", items: [{ productName: "Pizza", quantity: 1 }], ...extras } as Order,
});
const scheduled = (status: ScheduledOrder["status"], extras: Partial<ScheduledOrder> = {}): KanbanCard => ({
  kind: "scheduled",
  data: { id: "same", code: "ENC-001", status, source: "PUBLIC_LINK", customerName: "Maria", scheduledFor: "2026-12-22T15:00:00-03:00",
    balanceDue: 39.90, items: [{ description: "Bolo", quantity: 1 }], ...extras } as ScheduledOrder,
});

describe("restaurant order Kanban contract", () => {
  it("maps quote to acceptance but doesn't pretend regular NEW needs quote approval", () => {
    expect(cardStage(scheduled("QUOTE"))).toBe("approval");
    expect(cardStage(regular("NEW"))).toBe("accepted");
    expect(cardStage(scheduled("CONFIRMED"))).toBe("accepted");
    expect(cardStage(regular("PREPARING"))).toBe("production");
    expect(cardStage(scheduled("DELIVERED"))).toBe("completed");
    expect(cardStage(regular("COMPLETED"))).toBe("completed");
    expect(cardStage(regular("CANCELLED"))).toBeUndefined();
    expect(cardStage(scheduled("CANCELLED"))).toBeUndefined();
  });
  it("permits only the real next ordinary-order PATCH, never a fake delivery", () => {
    expect(getKanbanMove(regular("NEW"), "production")).toEqual({ kind: "order", status: "PREPARING" });
    expect(getKanbanMove(regular("PREPARING"), "ready")).toEqual({ kind: "order", status: "READY" });
    expect(getKanbanMove(regular("READY"), "completed")).toEqual({ kind: "settlement" });
    expect(getKanbanMove(regular("NEW"), "completed")).toBeNull();
    expect(getKanbanMove(regular("READY"), "accepted")).toBeNull();
    expect(getKanbanMove(regular("COMPLETED"), "ready")).toBeNull();
  });
  it("requires each quote approval and production step, and confirmation for the financial delivery step", () => {
    expect(getKanbanMove(scheduled("QUOTE"), "accepted")).toEqual({ kind: "scheduled", status: "CONFIRMED" });
    expect(getKanbanMove(scheduled("QUOTE"), "production")).toBeNull();
    expect(getKanbanMove(scheduled("CONFIRMED"), "production")).toEqual({ kind: "scheduled", status: "IN_PRODUCTION" });
    expect(getKanbanMove(scheduled("IN_PRODUCTION"), "ready")).toEqual({ kind: "scheduled", status: "READY" });
    expect(getKanbanMove(scheduled("READY"), "completed")).toEqual({ kind: "scheduled", status: "DELIVERED", confirmReceipt: true });
    expect(getKanbanMove(scheduled("DELIVERED"), "ready")).toBeNull();
    expect(getKanbanMove(scheduled("CANCELLED"), "accepted")).toBeNull();
  });
  it("plans skipped steps without inventing a payment or reversing states", () => {
    expect(getKanbanPath(scheduled("QUOTE"), "production")).toEqual([
      { kind: "scheduled", status: "CONFIRMED" },
      { kind: "scheduled", status: "IN_PRODUCTION" },
    ]);
    expect(getKanbanPath(scheduled("QUOTE"), "completed")).toEqual([
      { kind: "scheduled", status: "CONFIRMED" },
      { kind: "scheduled", status: "IN_PRODUCTION" },
      { kind: "scheduled", status: "READY" },
      { kind: "scheduled", status: "DELIVERED", confirmReceipt: true },
    ]);
    expect(getKanbanPath(regular("NEW"), "completed")).toEqual([
      { kind: "order", status: "PREPARING" },
      { kind: "order", status: "READY" },
      { kind: "settlement" },
    ]);
    expect(cardStage(projectKanbanCard(regular("NEW"), "completed"))).toBe("ready");
    expect(getKanbanPath(scheduled("READY"), "accepted")).toEqual([]);
  });
  it("does not let a personalized pending quote jump directly to kitchen production",()=>{
    const quote=scheduled("QUOTE",{needsHumanConversation:true});
    expect(getKanbanPath(quote,"accepted")).toEqual([]);
    expect(getKanbanPath(quote,"production")).toEqual([]);
    expect(cardStage(projectKanbanCard(quote,"production"))).toBe("approval");
    expect(getKanbanPath(scheduled("CONFIRMED",{needsHumanConversation:true}),"production")).toEqual([{kind:"scheduled",status:"IN_PRODUCTION"}]);
  });
  it("keeps source identity distinct and offers date, kind and item filters", () => {
    const cards = [regular("NEW"), scheduled("QUOTE"), regular("COMPLETED", { id: "previous", completedAt: "2026-12-21T13:00:00-03:00" }), scheduled("CANCELLED"), scheduled("CONFIRMED", { id: "future", scheduledFor: "2027-01-03T14:00:00-03:00" })];
    expect(cardKey(cards[0])).not.toBe(cardKey(cards[1]));
    expect(filterKanbanCards(cards, "", "active", "all", "2026-12-22")).toHaveLength(3);
    expect(filterKanbanCards(cards, "", "today", "scheduled", "2026-12-22")).toEqual([cards[1]]);
    expect(filterKanbanCards(cards, "pizza", "all", "all", "2026-12-22")).toHaveLength(2);
  });
});
