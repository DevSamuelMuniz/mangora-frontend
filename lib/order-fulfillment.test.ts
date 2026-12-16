import { describe, expect, it } from "vitest";
import {
  computeOrderTotal,
  formatDeliveryAddress,
  orderFulfillmentDetail,
  parseMoneyInput,
  validateOrderFulfillment,
} from "./order-fulfillment";
import type { Order } from "@/types/order";

const baseForm = {
  deliveryFee: 0, changeFor: null, tableLabel: "", deliveryStreet: "", deliveryDistrict: "",
};

describe("computeOrderTotal", () => {
  it("delivery soma a taxa; mesa/retirada/balcão não", () => {
    expect(computeOrderTotal(80, 5, "DELIVERY", 7.5)).toBe(82.5);
    expect(computeOrderTotal(80, 5, "ON_SITE", 7.5)).toBe(75);
    expect(computeOrderTotal(80, 0, "PICKUP", 0)).toBe(80);
    expect(computeOrderTotal(80, 0, "COUNTER", 0)).toBe(80);
  });
});

describe("validateOrderFulfillment", () => {
  it("mesa exige identificação", () => {
    expect(validateOrderFulfillment({ ...baseForm, fulfillment: "ON_SITE" }, 60)).toContain("mesa");
    expect(validateOrderFulfillment({ ...baseForm, fulfillment: "ON_SITE", tableLabel: "Mesa 4" }, 60)).toBeNull();
  });

  it("delivery exige rua e bairro", () => {
    expect(validateOrderFulfillment({ ...baseForm, fulfillment: "DELIVERY", deliveryDistrict: "Centro" }, 60)).toContain("rua e bairro");
    expect(validateOrderFulfillment({
      ...baseForm, fulfillment: "DELIVERY", deliveryStreet: "Rua X", deliveryDistrict: "Centro", deliveryFee: 5,
    }, 65)).toBeNull();
  });

  it("troco para menor que o total é recusado", () => {
    expect(validateOrderFulfillment({ ...baseForm, fulfillment: "PICKUP", changeFor: 50 }, 60)).toContain("troco");
    expect(validateOrderFulfillment({ ...baseForm, fulfillment: "PICKUP", changeFor: 100 }, 60)).toBeNull();
  });
});

describe("parseMoneyInput", () => {
  it("aceita vírgula, ponto e vazio", () => {
    expect(parseMoneyInput("7,50")).toBe(7.5);
    expect(parseMoneyInput("7.50")).toBe(7.5);
    expect(parseMoneyInput("1.234,56")).toBe(1234.56);
    expect(parseMoneyInput("")).toBe(0);
  });
});

describe("formatDeliveryAddress / orderFulfillmentDetail", () => {
  const order = {
    fulfillment: "DELIVERY",
    tableLabel: null,
    deliveryStreet: "Rua das Flores", deliveryNumber: "123",
    deliveryDistrict: "Jordão Baixo", deliveryCity: "Recife",
    deliveryReference: "Perto da praça",
  } as Order;

  it("monta o endereço em uma linha", () => {
    expect(formatDeliveryAddress(order)).toBe("Rua das Flores, 123 - Jordão Baixo - Recife (Perto da praça)");
    expect(orderFulfillmentDetail(order)).toContain("Rua das Flores");
  });

  it("mesa mostra a mesa; pedido antigo sem snapshot mostra nada", () => {
    expect(orderFulfillmentDetail({ ...order, fulfillment: "ON_SITE", tableLabel: "Mesa 4" })).toBe("Mesa 4");
    expect(formatDeliveryAddress({ ...order, deliveryStreet: null })).toBeNull();
    expect(orderFulfillmentDetail({ ...order, fulfillment: "PICKUP" })).toBeNull();
  });
});
