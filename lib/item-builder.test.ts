import { describe, expect, it } from "vitest";

import {
  builderKindOf,
  itemCompositionLines,
  localOptionSnapshot,
  missingGroups,
  optionDisplayName,
  previewOptionPrice,
  type OptionSelection,
} from "@/lib/item-builder";
import { localSnapshot, previewPizzaPrice } from "@/lib/pizza-builder";
import type { OptionBuilderCatalog } from "@/types/item-builder";
import type { PizzaCatalog } from "@/types/pizza-builder";

const burgerCatalog: OptionBuilderCatalog = {
  groups: [
    {
      id: "pao", kind: "BURGER", name: "Pão", selectionType: "SINGLE",
      minSelect: 1, maxSelect: 1, sortOrder: 0, active: true,
      options: [
        { id: "brioche", groupId: "pao", name: "Brioche", price: 0, sortOrder: 0, active: true },
        { id: "australiano", groupId: "pao", name: "Australiano", price: 2, sortOrder: 1, active: true },
      ],
    },
    {
      id: "adicionais", kind: "BURGER", name: "Adicionais", selectionType: "MULTI",
      minSelect: 0, maxSelect: 2, sortOrder: 1, active: true,
      options: [
        { id: "bacon", groupId: "adicionais", name: "Bacon", price: 6, sortOrder: 0, active: true },
        { id: "ovo", groupId: "adicionais", name: "Ovo", price: 3, sortOrder: 1, active: true },
      ],
    },
  ],
  quickNotes: [{ id: "sem-cebola", kind: "BURGER", label: "Sem cebola", sortOrder: 0, active: true }],
};

const selection: OptionSelection = {
  selections: { pao: ["australiano"], adicionais: ["bacon", "ovo"] },
  quickNoteIds: ["sem-cebola"],
  note: "",
  quantity: 1,
};

describe("montador generalizado (frontend)", () => {
  it("preço = base + acréscimos; grupo obrigatório trava", () => {
    expect(previewOptionPrice(burgerCatalog, 25, selection)).toEqual({
      basePrice: 25, optionsTotal: 11, unitPrice: 36,
    });
    const incomplete = { ...selection, selections: { adicionais: ["bacon"] } };
    expect(missingGroups(burgerCatalog, incomplete).map((g) => g.name)).toEqual(["Pão"]);
    expect(previewOptionPrice(burgerCatalog, 25, incomplete)).toBeNull();
  });

  it("snapshot e linhas legíveis para carrinho/cozinha", () => {
    const snapshot = localOptionSnapshot("BURGER", burgerCatalog, 25, selection);
    expect(snapshot?.pricing.unitPrice).toBe(36);
    expect(optionDisplayName("Smash da casa", snapshot!)).toContain("Australiano");
    expect(itemCompositionLines(snapshot!)).toEqual([
      "Pão: Australiano",
      "Adicionais: Bacon, Ovo",
      "Sem cebola",
    ]);
  });

  it("tipo do produto só abre montador em restaurante com módulo ligado", () => {
    const modules = new Set(["pizzaBuilder"]);
    expect(builderKindOf({ builderKind: "SUSHI" }, "RESTAURANT", modules)).toBe("SUSHI");
    expect(builderKindOf({ builderKind: "SUSHI" }, "MARKET", modules)).toBeNull();
    expect(builderKindOf({ builderKind: null }, "RESTAURANT", modules)).toBeNull();
  });

  it("regressão pizza: meio a meio G + borda + sem cebola fecha R$ 65,90", () => {
    const catalog: PizzaCatalog = {
      halfPriceRule: "MAX",
      sizes: [{ id: "g", name: "G", sortOrder: 0, active: true }],
      flavors: [
        { id: "calabresa", name: "Calabresa", description: null, sortOrder: 0, active: true, prices: [{ sizeId: "g", price: 57.9 }] },
        { id: "portuguesa", name: "Portuguesa", description: null, sortOrder: 1, active: true, prices: [{ sizeId: "g", price: 59.9 }] },
      ],
      crusts: [{ id: "catupiry", name: "Catupiry", sortOrder: 0, active: true, prices: [{ sizeId: "g", price: 6 }] }],
      extras: [],
      quickNotes: [{ id: "sem-cebola", label: "Sem cebola", sortOrder: 0, active: true }],
    };
    const pizzaSelection = {
      sizeId: "g",
      flavorIds: ["calabresa", "portuguesa"],
      crustId: "catupiry",
      extras: [],
      quickNoteIds: ["sem-cebola"],
      note: "",
      quantity: 1,
    };
    expect(previewPizzaPrice(catalog, pizzaSelection)?.unitPrice).toBe(65.9);
    const snapshot = localSnapshot(catalog, pizzaSelection);
    expect(itemCompositionLines(snapshot!)).toContain("Sem cebola");
  });
});
