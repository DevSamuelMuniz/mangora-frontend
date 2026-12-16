import { describe, expect, it } from "vitest";
import {
  compositionLines,
  isPizzaBuilderProduct,
  localSnapshot,
  previewPizzaPrice,
  type PizzaSelection,
} from "./pizza-builder";
import type { PizzaCatalog } from "@/types/pizza-builder";

const catalog: PizzaCatalog = {
  halfPriceRule: "MAX",
  sizes: [
    { id: "m", name: "M", sortOrder: 0, active: true },
    { id: "g", name: "G", sortOrder: 1, active: true },
  ],
  flavors: [
    {
      id: "calabresa", name: "Calabresa", description: null, sortOrder: 0, active: true,
      prices: [{ sizeId: "m", price: 44.9 }, { sizeId: "g", price: 59.9 }],
    },
    {
      id: "portuguesa", name: "Portuguesa", description: null, sortOrder: 1, active: true,
      prices: [{ sizeId: "g", price: 69.9 }],
    },
  ],
  crusts: [
    {
      id: "catupiry", name: "Catupiry", sortOrder: 0, active: true,
      prices: [{ sizeId: "m", price: 10 }, { sizeId: "g", price: 14 }],
    },
  ],
  extras: [
    { id: "bacon", name: "Bacon", price: 12, allowHalf: true, sortOrder: 0, active: true },
  ],
  quickNotes: [{ id: "sem-cebola", label: "Sem cebola", sortOrder: 0, active: true }],
};

const selection: PizzaSelection = {
  sizeId: "g",
  flavorIds: ["calabresa", "portuguesa"],
  crustId: "catupiry",
  extras: [{ extraId: "bacon", scope: "FIRST_HALF" }],
  quickNoteIds: ["sem-cebola"],
  note: "",
  quantity: 1,
};

describe("previewPizzaPrice", () => {
  it("meio a meio pelo maior valor + borda do tamanho + adicional numa metade", () => {
    expect(previewPizzaPrice(catalog, selection)?.unitPrice).toBe(89.9);
  });

  it("média quando a loja configura", () => {
    const average = { ...catalog, halfPriceRule: "AVERAGE" as const };
    expect(
      previewPizzaPrice(average, { ...selection, crustId: null, extras: [] })?.unitPrice,
    ).toBe(64.9);
  });

  it("sabor sem preço no tamanho não precifica", () => {
    expect(
      previewPizzaPrice(catalog, { ...selection, sizeId: "m", flavorIds: ["portuguesa"] }),
    ).toBeNull();
  });
});

describe("isPizzaBuilderProduct", () => {
  it("só abre montador em restaurante com módulo ligado", () => {
    const pizza = { builderKind: "PIZZA" as const };
    expect(isPizzaBuilderProduct(pizza, "RESTAURANT", new Set(["pizzaBuilder"]))).toBe(true);
    expect(isPizzaBuilderProduct(pizza, "MARKET", new Set(["pizzaBuilder"]))).toBe(false);
    expect(isPizzaBuilderProduct(pizza, "RESTAURANT", new Set())).toBe(false);
    expect(isPizzaBuilderProduct({ builderKind: null }, "RESTAURANT", new Set(["pizzaBuilder"]))).toBe(false);
  });
});

describe("compositionLines", () => {
  it("descreve metades, borda, adicional vinculado e observação", () => {
    const snapshot = localSnapshot(catalog, selection);
    expect(snapshot).not.toBeNull();
    expect(compositionLines(snapshot!)).toEqual([
      "1/2 Calabresa, 1/2 Portuguesa · tamanho G",
      "Borda Catupiry",
      "+ Bacon (1ª metade)",
      "Sem cebola",
    ]);
  });
});
