import { describe, expect, it } from "vitest";
import {
  getSegmentPreset,
  isNavItemVisible,
  normalizeSegment,
  resolveModules,
  scheduledOrdersLabel,
  segmentLabel,
  sortByPresetOrder,
} from "./segments";

describe("normalizeSegment", () => {
  it("aceita os valores canônicos do contrato", () => {
    expect(normalizeSegment("RESTAURANT")).toBe("RESTAURANT");
    expect(normalizeSegment("BEAUTY")).toBe("BEAUTY");
    expect(normalizeSegment("TECHNICAL_SERVICE")).toBe("TECHNICAL_SERVICE");
    expect(normalizeSegment("FASHION")).toBe("FASHION");
    expect(normalizeSegment("MARKET")).toBe("MARKET");
  });

  it("normaliza valores legados do backend atual", () => {
    expect(normalizeSegment("SNACK_BAR")).toBe("RESTAURANT");
    expect(normalizeSegment("BAKERY")).toBe("RESTAURANT");
    expect(normalizeSegment("SALON")).toBe("BEAUTY");
    expect(normalizeSegment("BARBERSHOP")).toBe("BEAUTY");
    expect(normalizeSegment("TECHNICAL_ASSISTANCE")).toBe("TECHNICAL_SERVICE");
    expect(normalizeSegment("RETAIL")).toBe("MARKET");
    expect(normalizeSegment("SERVICE_PROVIDER")).toBe("TECHNICAL_SERVICE");
    expect(normalizeSegment("OTHER")).toBe("MARKET");
  });

  it("desconhecido ou ausente cai em MARKET, sem regressão", () => {
    expect(normalizeSegment("QUALQUER_COISA")).toBe("MARKET");
    expect(normalizeSegment(null)).toBe("MARKET");
    expect(normalizeSegment(undefined)).toBe("MARKET");
    expect(normalizeSegment("")).toBe("MARKET");
  });
});

describe("resolveModules", () => {
  it("sem modules na API, deriva do preset do segmento", () => {
    const beauty = resolveModules("BEAUTY");
    expect(beauty.has("services")).toBe(true);
    expect(beauty.has("orders")).toBe(true);
    expect(beauty.has("purchases")).toBe(true);
    expect(beauty.has("labels")).toBe(true);
    expect(beauty.has("transfers")).toBe(true);
    expect(beauty.has("lots")).toBe(true);
  });

  it("matriz uniforme 27/12: base genérica ligada nos 5 segmentos", () => {
    const generic = ["pos", "orders", "services", "inventory", "purchases", "labels", "employees", "reports", "scheduledOrders"] as const;
    for (const segment of ["RESTAURANT", "BEAUTY", "TECHNICAL_SERVICE", "FASHION", "MARKET"] as const) {
      const modules = resolveModules(segment);
      for (const key of generic) expect(modules.has(key), `${segment}/${key}`).toBe(true);
    }
    // Mesas/KDS/montador só restaurante por padrão.
    for (const segment of ["BEAUTY", "TECHNICAL_SERVICE", "FASHION", "MARKET"] as const) {
      const modules = resolveModules(segment);
      expect(modules.has("tables")).toBe(false);
      expect(modules.has("kitchen")).toBe(false);
      expect(modules.has("pizzaBuilder")).toBe(false);
    }
    // Transfers/lots em todos os segmentos, mesma matriz do backend.
    expect(resolveModules("MARKET").has("transfers")).toBe(true);
    expect(resolveModules("MARKET").has("lots")).toBe(true);
    expect(resolveModules("FASHION").has("transfers")).toBe(true);
  });

  it("mercado mantém todos os módulos (loja de regressão)", () => {
    const market = resolveModules("MARKET");
    expect(market.has("orders")).toBe(true);
    expect(market.has("lots")).toBe(true);
    expect(market.has("transfers")).toBe(true);
    expect(market.has("scheduledOrders")).toBe(true);
    expect(market.has("services")).toBe(true);
    expect(market.has("labels")).toBe(true);
    expect(market.has("pizzaBuilder")).toBe(false);
    expect(market.has("kitchen")).toBe(false);
    expect(market.has("tables")).toBe(false);
  });

  it("montador de pizza só liga no preset restaurante", () => {
    expect(resolveModules("RESTAURANT").has("pizzaBuilder")).toBe(true);
    expect(resolveModules("RESTAURANT").has("kitchen")).toBe(true);
    expect(resolveModules("BEAUTY").has("kitchen")).toBe(false);
    expect(resolveModules("FASHION").has("kitchen")).toBe(false);
    expect(resolveModules("BEAUTY").has("pizzaBuilder")).toBe(false);
    expect(resolveModules("FASHION").has("pizzaBuilder")).toBe(false);
  });

  it("mesas só ligam no preset restaurante", () => {
    expect(resolveModules("RESTAURANT").has("tables")).toBe(true);
    for (const segment of ["BEAUTY", "TECHNICAL_SERVICE", "FASHION", "MARKET"] as const) {
      expect(resolveModules(segment).has("tables")).toBe(false);
    }
    const restaurant = getSegmentPreset("RESTAURANT");
    expect(restaurant.itemOrder.indexOf("tables")).toBe(restaurant.itemOrder.indexOf("kitchen") + 1);
    expect(isNavItemVisible("tables", resolveModules("RESTAURANT"))).toBe(true);
    expect(isNavItemVisible("tables", resolveModules("MARKET"))).toBe(false);
  });

  it("lista de chaves da API é a lista efetiva", () => {
    const modules = resolveModules("BEAUTY", ["pos", "reports"]);
    expect([...modules].sort()).toEqual(["pos", "reports"]);
  });

  it("mapa chave->boolean faz override sobre o preset", () => {
    const modules = resolveModules("RESTAURANT", { labels: true, orders: false });
    expect(modules.has("labels")).toBe(true);
    expect(modules.has("orders")).toBe(false);
    expect(modules.has("pos")).toBe(true);
  });

  it("lista de objetos respeita enabled=false e ignora chave desconhecida", () => {
    const modules = resolveModules("MARKET", [
      { key: "pos", enabled: true },
      { module: "orders", enabled: false },
      { key: "agenda", enabled: true },
    ]);
    expect([...modules]).toEqual(["pos"]);
  });

  it("modules vazio ou inválido não quebra: volta ao preset", () => {
    expect(resolveModules("FASHION", []).has("labels")).toBe(true);
    expect(resolveModules("FASHION", {}).has("labels")).toBe(true);
  });
});

describe("menu por segmento", () => {
  it("módulo oculto some do menu; núcleo sempre aparece", () => {
    const beauty = resolveModules("BEAUTY");
    expect(isNavItemVisible("orders", beauty)).toBe(true);
    expect(isNavItemVisible("tables", beauty)).toBe(false);
    // Uniformização 27/12: lotes/transfers ligados nos 5 segmentos.
    expect(isNavItemVisible("batches", beauty)).toBe(true);
    expect(isNavItemVisible("services", beauty)).toBe(true);
    expect(isNavItemVisible("customers", beauty)).toBe(true);
    expect(isNavItemVisible("finance", beauty)).toBe(true);
  });

  it("vocabulário muda por segmento com fallback", () => {
    expect(segmentLabel(getSegmentPreset("RESTAURANT"), "products", "Produtos")).toBe("Cardápio");
    expect(segmentLabel(getSegmentPreset("BEAUTY"), "employees", "Funcionários")).toBe("Profissionais");
    expect(segmentLabel(getSegmentPreset("TECHNICAL_SERVICE"), "products", "Produtos")).toBe("Peças e acessórios");
    expect(segmentLabel(getSegmentPreset("FASHION"), "products", "Produtos")).toBe("Peças");
    expect(segmentLabel(getSegmentPreset("MARKET"), "products", "Produtos")).toBe("Produtos");
    expect(segmentLabel(getSegmentPreset("MARKET"), "customers", "Clientes")).toBe("Clientes");
  });

  it("ação principal abre na operação do segmento", () => {
    expect(getSegmentPreset("RESTAURANT").primaryAction.href).toBe("/pdv");
    expect(getSegmentPreset("BEAUTY").primaryAction.href).toBe("/servicos");
    expect(getSegmentPreset("TECHNICAL_SERVICE").primaryAction.href).toBe("/produtos");
    expect(getSegmentPreset("FASHION").primaryAction.href).toBe("/produtos");
    expect(getSegmentPreset("MARKET").primaryAction.href).toBe("/pdv");
  });

  it("encomendas: preset ligado em todos os segmentos, vocabulário por segmento", () => {
    for (const segment of ["RESTAURANT", "BEAUTY", "TECHNICAL_SERVICE", "FASHION", "MARKET"] as const) {
      expect(resolveModules(segment).has("scheduledOrders")).toBe(true);
      expect(isNavItemVisible("scheduledOrders", resolveModules(segment))).toBe(true);
      // Desligável manualmente pelo dono em qualquer segmento.
      expect(resolveModules(segment, { scheduledOrders: false }).has("scheduledOrders")).toBe(false);
    }
    expect(scheduledOrdersLabel("RESTAURANT")).toBe("Encomendas");
    expect(scheduledOrdersLabel("FASHION")).toBe("Encomendas");
    expect(scheduledOrdersLabel("MARKET")).toBe("Pedidos programados");
    expect(scheduledOrdersLabel("BEAUTY")).toBe("Pedidos programados");
    expect(scheduledOrdersLabel("TECHNICAL_SERVICE")).toBe("Entregas programadas");
    expect(segmentLabel(getSegmentPreset("TECHNICAL_SERVICE"), "scheduledOrders", "Encomendas")).toBe("Entregas programadas");
  });

  it("ordenação segue o preset e mantém desconhecidos no fim", () => {
    const preset = getSegmentPreset("RESTAURANT");
    const sorted = sortByPresetOrder([{ key: "cash" }, { key: "orders" }, { key: "pos" }, { key: "zzz" }], preset.itemOrder, (item) => item.key);
    expect(sorted.map((item) => item.key)).toEqual(["orders", "pos", "cash", "zzz"]);
  });
});
