import { describe, expect, it } from "vitest";
import { findExactCode, isSellableInPos, posCategories, searchPosProducts, topSellers } from "./pdv";
import type { Product } from "@/types/product";

function product(partial: Partial<Product>): Product {
  return {
    id: partial.id ?? Math.random().toString(36).slice(2),
    companyId: "c1",
    name: "Produto",
    sku: "SKU-1",
    barcode: null,
    category: "Pizzas",
    categoryId: "cat1",
    itemType: "PRODUCT",
    description: null,
    price: 10,
    stock: 10,
    reservedStock: 0,
    minimumStock: 0,
    durationMinutes: null,
    trackStock: true,
    active: true,
    imageUrl: null,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

const pizza = product({ id: "pizza", name: "Pizza Calabresa G", sku: "PIZ-CAL-G", barcode: "7891001", price: 59.9, salesCount: 40 });
const mussarela = product({ id: "mussarela", name: "Mussarela (kg)", category: "Insumos", price: 0.01, sellableInPos: false });
const caixaPizza = product({ id: "caixa", name: "Caixa de pizza", category: "Insumos", price: 0.01 });
const coca = product({ id: "coca", name: "Coca-Cola 2L", category: "Bebidas", sku: "BEB-COCA-2L", barcode: "7891002", salesCount: 25 });
const catalog = [mussarela, caixaPizza, coca, pizza];

describe("vendável no PDV", () => {
  it("flag ausente = vendável; flag false esconde", () => {
    expect(isSellableInPos(pizza)).toBe(true);
    expect(isSellableInPos(mussarela)).toBe(false);
  });

  it("categoria Insumos some da grade mesmo sem flag migrada", () => {
    expect(isSellableInPos(caixaPizza)).toBe(false);
    expect(posCategories(catalog)).toEqual(["Bebidas", "Pizzas"]);
  });

  it("busca não traz insumo nem vendendo por código", () => {
    expect(searchPosProducts(catalog, "mussarela", "Todos", "Todos")).toEqual([]);
    expect(findExactCode(catalog, "7891001")?.id).toBe("pizza");
    expect(findExactCode([product({ barcode: "999", category: "Insumos" })], "999")).toBeUndefined();
  });
});

describe("busca ao vivo ordenada", () => {
  it("filtra por nome sem Enter e ignora acento/caixa", () => {
    expect(searchPosProducts(catalog, "cala", "Todos", "Todos").map((p) => p.id)).toEqual(["pizza"]);
    expect(searchPosProducts(catalog, "COCA", "Todos", "Todos").map((p) => p.id)).toEqual(["coca"]);
  });

  it("ordena mais vendido antes do alfabético", () => {
    expect(searchPosProducts(catalog, "", "Todos", "Todos").map((p) => p.id)).toEqual(["pizza", "coca"]);
  });

  it("código exato por SKU também adiciona", () => {
    expect(findExactCode(catalog, "beb-coca-2l")?.id).toBe("coca");
  });
});

describe("mais vendidos", () => {
  it("só aparece quando o dado existe", () => {
    expect(topSellers(catalog).map((p) => p.id)).toEqual(["pizza", "coca"]);
    expect(topSellers([product({ name: "Sem dado" })])).toEqual([]);
  });
});
