import { describe, expect, it } from "vitest";

import {
  destinationForFulfillment,
  tableDestination,
  tableDisplayName,
  ticketFromOrder,
  ticketFromSale,
} from "@/lib/kitchen-ticket";
import type { Order } from "@/types/order";
import type { Sale } from "@/types/sale";

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: "o1", companyId: "c1", customerId: null, number: 12, code: "PED-12",
    status: "NEW", channel: "COUNTER", fulfillment: "ON_SITE",
    customerName: "Mesa 6", customerPhone: null, createdByName: "Atendente",
    scheduledAt: "2026-12-16T22:42:00.000Z", subtotal: 65.9, discount: 0, total: 65.9,
    tableLabel: "Mesa 6", tableId: "t6", table: { id: "t6", name: "Mesa 6" },
    notes: "Sem cebola na metade portuguesa", completedAt: null, cancelledAt: null,
    cancelReason: null, createdAt: "2026-12-16T22:42:00.000Z",
    updatedAt: "2026-12-16T22:42:00.000Z", sale: null,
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
        extras: [{ id: "e1", name: "Bacon", scope: "WHOLE", price: 6, chargedPrice: 6 }],
        quickNotes: [], note: null,
        pricing: { halfPriceRule: "MAX", basePrice: 57.9, crustPrice: 8, extrasTotal: 6, unitPrice: 71.9 },
      },
    }],
    ...overrides,
  };
}

describe("destino da comanda", () => {
  it("mesa sai bem grande, com ou sem a palavra Mesa no nome", () => {
    expect(tableDestination("Mesa 6")).toBe("MESA 6");
    expect(tableDestination("6")).toBe("MESA 6");
    expect(tableDestination("Varanda 2")).toBe("VARANDA 2");
    expect(tableDestination("")).toBe("MESA");
    expect(tableDisplayName("6")).toBe("Mesa 6");
    expect(tableDisplayName("Mesa 6")).toBe("Mesa 6");
  });

  it("delivery, retirada e balcão têm destino próprio", () => {
    expect(destinationForFulfillment("DELIVERY")).toBe("DELIVERY");
    expect(destinationForFulfillment("PICKUP")).toBe("RETIRADA");
    expect(destinationForFulfillment("COUNTER")).toBe("BALCÃO");
    expect(destinationForFulfillment("ON_SITE", "Mesa 6")).toBe("MESA 6");
  });
});

describe("comanda do pedido", () => {
  it("mesa 6: destino, número, cliente, composição e observação — sem preço", () => {
    const ticket = ticketFromOrder(order());
    expect(ticket.key).toBe("order:o1");
    expect(ticket.destination).toBe("MESA 6");
    expect(ticket.orderLabel).toBe("Pedido #12");
    expect(ticket.timeLabel).toMatch(/\d{2}\/\d{2}.*\d{2}:\d{2}/);
    expect(ticket.customerName).toBe("Mesa 6");
    expect(ticket.notes).toBe("Sem cebola na metade portuguesa");
    expect(ticket.items).toEqual([{
      title: "1× Pizza montada",
      details: [
        "1/2 Calabresa, 1/2 Portuguesa · tamanho G",
        "Borda Catupiry",
        "+ Bacon (pizza inteira)",
      ],
    }]);
    const printed = JSON.stringify(ticket);
    expect(printed).not.toContain("65");
    expect(printed).not.toContain("R$");
  });

  it("pedido antigo só com tableLabel continua imprimindo a mesa", () => {
    const ticket = ticketFromOrder(order({ table: null, tableId: null, tableLabel: "Mesa 4" }));
    expect(ticket.destination).toBe("MESA 4");
  });
});

describe("comanda da venda do PDV", () => {
  it("usa o destino do atendimento e não leva preço", () => {
    const sale = {
      id: "s1", number: 34, customerName: "Consumidor", notes: null,
      createdAt: "2026-12-16T22:42:00.000Z",
      items: [{
        id: "i1", saleId: "s1", productId: "p1", productName: "Suco de laranja",
        sku: "SUC", quantity: 2, returnedQuantity: 0, unitPrice: 9, subtotal: 18,
        trackStock: false, composition: null,
      }],
    } as unknown as Sale;
    const ticket = ticketFromSale(sale, "RETIRADA", "Sem gelo");
    expect(ticket.key).toBe("sale:s1");
    expect(ticket.destination).toBe("RETIRADA");
    expect(ticket.orderLabel).toBe("Venda #34");
    expect(ticket.items).toEqual([{ title: "2× Suco de laranja", details: [] }]);
    expect(ticket.notes).toBe("Sem gelo");
    expect(JSON.stringify(ticket)).not.toContain("18");
  });
});
