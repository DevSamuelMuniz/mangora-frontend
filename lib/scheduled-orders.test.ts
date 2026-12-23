import { scheduledDayKey } from "@/lib/scheduled-orders";
import { describe, expect, it } from "vitest";

import {
  capacityPercent,
  groupScheduledOrdersByDay,
  nextScheduledOrderStatus,
  scheduledBalance,
  scheduledItemsLabel,
  scheduledItemsTotal,
  scheduledRange,
  whatsappTemplate,
  whatsappUrl,
} from "./scheduled-orders";
import type { ScheduledOrder } from "@/types/scheduled-order";

function order(partial: Partial<ScheduledOrder>): ScheduledOrder {
  return {
    id: "1",
    code: "ENC-1",
    customerName: "Maria Silva",
    customerPhone: "(81) 99999-1234",
    scheduledFor: "2026-12-18T15:00:00",
    fulfillment: "PICKUP",
    status: "CONFIRMED",
    total: 200,
    depositPaid: 80,
    balanceDue: 120,
    checklist: [],
    items: [
      { id: "i1", description: "Bolo de cenoura", variation: "2kg", quantity: 1, unitPrice: 150 },
      { id: "i2", description: "Brigadeiro", quantity: 1, unitPrice: 50 },
    ],
    ...partial,
  };
}

describe("restante calculado", () => {
  it("total dos itens e restante = total − sinal", () => {
    expect(scheduledItemsTotal(order({}).items)).toBe(200);
    expect(scheduledBalance(200, 80)).toBe(120);
    expect(scheduledBalance(99.9, 33.33)).toBe(66.57);
    expect(scheduledBalance(50, 80)).toBe(0);
  });
});

describe("fluxo de status", () => {
  it("orçamento → confirmado → produção → pronto → entregue", () => {
    expect(nextScheduledOrderStatus("QUOTE")).toBe("CONFIRMED");
    expect(nextScheduledOrderStatus("CONFIRMED")).toBe("IN_PRODUCTION");
    expect(nextScheduledOrderStatus("IN_PRODUCTION")).toBe("READY");
    expect(nextScheduledOrderStatus("READY")).toBe("DELIVERED");
    expect(nextScheduledOrderStatus("DELIVERED")).toBeNull();
    expect(nextScheduledOrderStatus("CANCELLED")).toBeNull();
  });
});

describe("janelas hoje/amanhã/semana e agrupamento", () => {
  const now = new Date(2026, 11, 17, 14, 0); // 17/12/2026 local
  it("hoje, amanhã e semana são janelas [from, to) locais", () => {
    const today = scheduledRange("today", now);
    expect(today.from.getDate()).toBe(17);
    expect(today.to.getDate()).toBe(18);
    const tomorrow = scheduledRange("tomorrow", now);
    expect(tomorrow.from.getDate()).toBe(18);
    expect(tomorrow.to.getDate()).toBe(19);
    const week = scheduledRange("week", now);
    expect(week.from.getDate()).toBe(17);
    expect(week.to.getDate()).toBe(24);
  });

  it("agrupa por dia, ordena e marca lotado sem contar cancelado", () => {
    const days = groupScheduledOrdersByDay(
      [
        order({ id: "a", scheduledFor: "2026-12-18T15:00:00" }),
        order({ id: "b", scheduledFor: "2026-12-17T10:00:00" }),
        order({ id: "c", scheduledFor: "2026-12-18T09:00:00", status: "CANCELLED" }),
        order({ id: "d", scheduledFor: "2026-12-18T18:00:00" }),
      ],
      1,
    );
    expect(days.map((day) => day.date)).toEqual(["2026-12-17", "2026-12-18"]);
    expect(days[1].count).toBe(2);
    expect(days[1].overloaded).toBe(true);
    expect(days[1].orders.map((item) => item.id)).toEqual(["c", "a", "d"]);
    expect(capacityPercent(2, 1)).toBe(100);
    expect(capacityPercent(1, null)).toBeNull();
  });
});

describe("WhatsApp manual (wa.me)", () => {
  it("monta wa.me/55<digitos> com mensagem codificada", () => {
    const url = whatsappUrl("(81) 99999-1234", "Olá, Maria! Pronto.");
    expect(url).toBe("https://wa.me/5581999991234?text=Ol%C3%A1%2C%20Maria!%20Pronto.");
    expect(whatsappUrl("123", "oi")).toBeNull();
    expect(whatsappUrl(null, "oi")).toBeNull();
  });

  it("modelos de confirmação, sinal/restante e pronto", () => {
    const data = {
      customerName: "Maria Silva",
      storeName: "Doceria Central",
      whenLabel: "18/12/2026 15:00",
      fulfillment: "PICKUP" as const,
      totalLabel: "R$ 200,00",
      depositLabel: "R$ 80,00",
      balanceLabel: "R$ 120,00",
      itemsLabel: scheduledItemsLabel(order({}).items),
    };
    expect(data.itemsLabel).toBe("1× Bolo de cenoura (2kg), 1× Brigadeiro");
    expect(whatsappTemplate("confirmation", data)).toContain("confirmada para 18/12/2026 15:00");
    expect(whatsappTemplate("balance", data)).toContain("restante de R$ 120,00");
    expect(whatsappTemplate("ready", data)).toContain("pronta para retirada");
  });
});

it("preserva o dia de calendário recebido na agenda sem deslocá-lo pelo fuso", () => {
  expect(scheduledDayKey("2026-12-22")).toBe("2026-12-22");
  expect(scheduledDayKey("2026-02-30")).toBe("");
});
