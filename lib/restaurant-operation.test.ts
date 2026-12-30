import { describe, expect, it } from "vitest";
import { operationLinks, restaurantOperationArea, restaurantOperationMenu } from "./restaurant-operation";
import { resolveModules } from "./segments";

describe("restaurant operation navigation", () => {
  const full = resolveModules("RESTAURANT");
  it("groups the seven original links into three destinations", () => {
    expect(restaurantOperationMenu(full, "OWNER").map((item) => [item.key, item.href])).toEqual([
      ["orders", "/pedidos"], ["kitchen", "/cozinha"], ["salesAndCash", "/vendas"],
    ]);
    expect(operationLinks("orders", full, "OWNER").map((item) => item.href)).toEqual(["/pedidos", "/mesas", "/encomendas"]);
    expect(operationLinks("salesAndCash", full, "OWNER").map((item) => item.href)).toEqual(["/vendas", "/caixa", "/pdv"]);
  });
  it("keeps old routes linked to their correct area, with exact path boundaries", () => {
    expect(restaurantOperationArea("/pedidos/novo")).toBe("orders");
    expect(restaurantOperationArea("/encomendas")).toBe("orders");
    expect(restaurantOperationArea("/mesas")).toBe("orders");
    expect(restaurantOperationArea("/caixa")).toBe("salesAndCash");
    expect(restaurantOperationArea("/pdv")).toBe("salesAndCash");
    expect(restaurantOperationArea("/vendas/nova")).toBe("salesAndCash");
    expect(restaurantOperationArea("/cozinha")).toBeNull();
    expect(restaurantOperationArea("/vendas-relatorio")).toBeNull();
  });
  it("uses enabled modules and falls back to the first available page", () => {
    const modules = resolveModules("RESTAURANT", { orders: false, tables: false, pos: false, kitchen: false });
    expect(restaurantOperationMenu(modules, "OWNER").map((item) => item.href)).toEqual(["/encomendas", "/vendas"]);
    expect(operationLinks("orders", modules, "OWNER").map((item) => item.href)).toEqual(["/encomendas"]);
    expect(operationLinks("salesAndCash", modules, "OWNER").map((item) => item.href)).toEqual(["/vendas", "/caixa"]);
  });
  it("retains the cashier role restriction and current simplified mode", () => {
    expect(operationLinks("salesAndCash", full, "EMPLOYEE").map((item) => item.href)).toEqual(["/vendas"]);
    expect(operationLinks("salesAndCash", full, "SELLER").map((item) => item.href)).toEqual(["/vendas", "/pdv"]);
    expect(operationLinks("salesAndCash", full, "CASHIER").map((item) => item.href)).toEqual(["/vendas", "/caixa", "/pdv"]);
    expect(restaurantOperationMenu(full, "OWNER", true).map((item) => item.key)).toEqual(["salesAndCash"]);
  });
});
