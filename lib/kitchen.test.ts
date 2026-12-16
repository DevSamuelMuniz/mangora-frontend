import { describe, expect, it } from "vitest";

import {
  groupKitchenQueue,
  isKitchenLate,
  kitchenItemLines,
  nextKitchenStatus,
  waitingMinutes,
} from "@/lib/kitchen";
import type { Order } from "@/types/order";

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: "o1", companyId: "c1", customerId: null, number: 7, code: "PED-7",
    status: "NEW", channel: "WHATSAPP", fulfillment: "DELIVERY",
    customerName: "Cliente", customerPhone: null, createdByName: "Caixa",
    scheduledAt: "2026-12-16T22:00:00.000Z", subtotal: 65.9, discount: 0, total: 65.9,
    notes: null, completedAt: null, cancelledAt: null, cancelReason: null,
    createdAt: "2026-12-16T22:00:00.000Z", updatedAt: "2026-12-16T22:00:00.000Z",
    items: [], sale: null, ...overrides,
  };
}

describe("cozinha/KDS", () => {
  it("avança NEW → PREPARING → READY e para aí", () => {
    expect(nextKitchenStatus("NEW")).toBe("PREPARING");
    expect(nextKitchenStatus("PREPARING")).toBe("READY");
    expect(nextKitchenStatus("READY")).toBeNull();
    expect(nextKitchenStatus("COMPLETED")).toBeNull();
  });

  it("agrupa só a fila de produção, mantendo a ordem de chegada", () => {
    const groups = groupKitchenQueue([
      order({ id: "a", status: "NEW" }),
      order({ id: "b", status: "PREPARING" }),
      order({ id: "c", status: "COMPLETED" }),
      order({ id: "d", status: "NEW" }),
      order({ id: "e", status: "CANCELLED" }),
    ]);
    expect(groups.NEW.map((item) => item.id)).toEqual(["a", "d"]);
    expect(groups.PREPARING.map((item) => item.id)).toEqual(["b"]);
    expect(groups.READY).toEqual([]);
  });

  it("tempo de espera e atraso a partir de 20 min em produção", () => {
    const now = new Date("2026-12-16T22:25:00.000Z");
    expect(waitingMinutes(order(), now)).toBe(25);
    expect(isKitchenLate(order(), now)).toBe(true);
    expect(isKitchenLate(order({ status: "READY" }), now)).toBe(false);
    expect(waitingMinutes(order(), new Date("2026-12-16T21:00:00.000Z"))).toBe(0);
  });

  it("comanda mostra composição meio a meio, borda e observação, sem preço", () => {
    const lines = kitchenItemLines(order({
      items: [{
        id: "i1", orderId: "o1", productId: "p1", productName: "Pizza montada",
        sku: "PIZ", quantity: 1, unitPrice: 65.9, subtotal: 65.9, trackStock: false,
        composition: {
          kind: "PIZZA", version: 1,
          size: { id: "g", name: "G" },
          flavors: [
            { id: "f1", name: "Calabresa", portion: "HALF", price: 57.9 },
            { id: "f2", name: "Portuguesa", portion: "HALF", price: 57.9 },
          ],
          crust: { id: "b1", name: "Catupiry", price: 8 },
          extras: [], quickNotes: ["Sem cebola"], note: null,
          pricing: { halfPriceRule: "MAX", basePrice: 57.9, crustPrice: 8, extrasTotal: 0, unitPrice: 65.9 },
        },
      }],
    }));
    expect(lines).toEqual([[
      "1× Pizza montada",
      "1/2 Calabresa, 1/2 Portuguesa · tamanho G",
      "Borda Catupiry",
      "Sem cebola",
    ]]);
    expect(lines.flat().join(" ")).not.toContain("65");
  });
});
