import { describe, expect, it } from "vitest";

import {
  cartLineKey,
  groupItemsByCategory,
  isPublicOrderSource,
  isSingleChoiceGroup,
  isValidPublicSlug,
  normalizePublicOrderConfigOptions,
  needsHumanConversation,
  normalizePublicStore,
  normalizePublicTracking,
  publicCartTotals,
  publicDescription,
  publicOrderKind,
  publicOrderVocabulary,
  publicOrderWhatsappMessage,
  slugifyPublicOrder,
  whatsappGreetingText,
  type PublicCartLine,
} from "@/lib/public-order";
import { isSensitivePath } from "@/lib/offline/security-policy";
import type { PublicOrderItem } from "@/types/public-order";

// Exemplo genérico de teste (catálogo real é sempre o da loja, editável).
const kit: PublicOrderItem = {
  id: "kit-1",
  name: "Kit festa (exemplo)",
  price: 200,
  category: "Kits",
  kind: "KIT",
  options: [
    { id: "s1", label: "Sabor A", priceDelta: 0, group: "Sabor" },
    { id: "t1", label: "Topo personalizado", priceDelta: 35, group: "Adicionais" },
  ],
};

describe("vocabulário por segmento", () => {
  it("confeitaria tem fluxo próprio e restaurante fala cardápio", () => {
    expect(publicOrderKind("CONFECTIONERY")).toBe("CONFECTIONERY");
    expect(publicOrderKind("BAKERY")).toBe("CONFECTIONERY");
    expect(publicOrderKind("RESTAURANT")).toBe("RESTAURANT");
    expect(publicOrderKind("BARBERSHOP")).toBe("BEAUTY");
    expect(publicOrderKind("TECHNICAL_ASSISTANCE")).toBe("TECHNICAL_SERVICE");
    expect(publicOrderKind("desconhecido")).toBe("MARKET");
    expect(publicOrderVocabulary("RESTAURANT").catalog).toBe("Cardápio");
    expect(publicOrderVocabulary("BEAUTY").fulfillments).toEqual(["ON_SITE"]);
    expect(publicOrderVocabulary("CONFECTIONERY").whenRequired).toBe(true);
  });

  it("casamento/personalizado desvia para conversa humana", () => {
    expect(needsHumanConversation("CONFECTIONERY", "CASAMENTO_PERSONALIZADO")).toBe(true);
    expect(needsHumanConversation("CONFECTIONERY", "BATIZADO")).toBe(false);
    expect(needsHumanConversation("RESTAURANT", "CASAMENTO_PERSONALIZADO")).toBe(false);
  });
});

describe("descrição pública sem vazamento interno", () => {
  it("remove custo interno e mantém o texto do cliente", () => {
    expect(publicDescription("Custo estimado: R$ 20,90")).toBeNull();
    expect(publicDescription("Calabresa, cebola e orégano. Custo: R$ 20,90")).toBe(
      "Calabresa, cebola e orégano.",
    );
    expect(publicDescription("Molho de tomate e mussarela (margem de 40%)")).toBe(
      "Molho de tomate e mussarela",
    );
    expect(publicDescription("Uso interno: conferir fornecedor")).toBeNull();
  });

  it("descrição legítima de cardápio continua intacta", () => {
    expect(publicDescription("Calabresa, cebola roxa e orégano. Serve 2 pessoas.")).toBe(
      "Calabresa, cebola roxa e orégano. Serve 2 pessoas.",
    );
    expect(publicDescription("Ótimo custo-benefício para a família")).toBe(
      "Ótimo custo-benefício para a família",
    );
    expect(publicDescription(null)).toBeNull();
    expect(publicDescription("   ")).toBeNull();
  });

  it("normalizePublicStore filtra item e fallback da mensagem de boas-vindas", () => {
    const data = normalizePublicStore({
      store: { name: "Loja", slug: "loja", description: "Custo interno da loja" },
      config: {},
      items: [
        { id: "1", name: "Pizza", price: 50, description: "Queijo e tomate. Custo: R$ 20,90" },
        { id: "2", name: "Suco", price: 10, description: "Custo estimado: R$ 3,00" },
      ],
    });
    expect(data?.config.welcomeMessage).toBeNull();
    expect(data?.items[0]?.description).toBe("Queijo e tomate.");
    expect(data?.items[1]?.description).toBeNull();
  });
});

describe("carrinho com sinal e restante", () => {
  it("soma opções, adicionais e calcula sinal pelo percentual da loja", () => {
    const line: PublicCartLine = {
      key: cartLineKey(kit.id, ["s1", "t1"]),
      item: kit,
      quantity: 2,
      options: kit.options,
    };
    const totals = publicCartTotals(
      [line],
      [{ addon: { id: "a1", label: "Caixa presente", price: 20 }, quantity: 1 }],
      50,
    );
    expect(totals.itemsTotal).toBe(470);
    expect(totals.total).toBe(490);
    expect(totals.deposit).toBe(245);
    expect(totals.remaining).toBe(245);
    expect(totals.count).toBe(3);
  });

  it("sem sinal configurado, restante é o total", () => {
    const totals = publicCartTotals(
      [{ key: "k", item: kit, quantity: 1, options: [] }],
      [],
      null,
    );
    expect(totals.deposit).toBe(0);
    expect(totals.remaining).toBe(200);
  });

  it("agrupa por categoria preservando ordem e detecta escolha única", () => {
    const groups = groupItemsByCategory([
      kit,
      { ...kit, id: "x", category: "Doces" },
      { ...kit, id: "y", category: null },
    ]);
    expect(groups.map((group) => group.category)).toEqual(["Kits", "Doces", "Destaques"]);
    expect(isSingleChoiceGroup("Sabor")).toBe(true);
    expect(isSingleChoiceGroup("Adicionais")).toBe(false);
    expect(isSingleChoiceGroup(null)).toBe(false);
  });
});

describe("slug, saudação e resumo de WhatsApp", () => {
  it("slugifica e valida o endereço do link", () => {
    expect(slugifyPublicOrder("Doces da Ana — Festas!")).toBe("doces-da-ana-festas");
    expect(isValidPublicSlug("doces-da-ana")).toBe(true);
    expect(isValidPublicSlug("ab")).toBe(false);
    expect(isValidPublicSlug("Doces Ana")).toBe(false);
  });

  it("normaliza config do backend com mapas de opções sem derrubar a tela", () => {
    const normalized = normalizePublicOrderConfigOptions({
      addons: [{ id: "topo", label: "Topo", price: 35 }],
      itemOptions: { "item-1": [{ id: "s1", label: "Ninho", priceDelta: 0, group: "Sabor" }] },
      categoryOptions: { Bolos: [{ id: "s2", label: "Chocolate", priceDelta: 0, group: "Sabor" }] },
    });
    expect(normalized.addons).toHaveLength(1);
    expect(normalized.itemOptions).toEqual([
      expect.objectContaining({ label: "Ninho", itemId: "item-1" }),
      expect.objectContaining({ label: "Chocolate", category: "Bolos" }),
    ]);
    expect(normalizePublicOrderConfigOptions(null)).toEqual({ addons: [], itemOptions: [] });
    expect(slugifyPublicOrder(null)).toBe("");
    expect(whatsappGreetingText(null, "https://x/pedido/loja")).toContain("nossa loja");
  });

  it("saudação curta leva o link e não vira textão", () => {
    const text = whatsappGreetingText("Doces da Ana", "https://www.mangora.com.br/pedido/doces-da-ana");
    expect(text).toContain("https://www.mangora.com.br/pedido/doces-da-ana");
    expect(text.length).toBeLessThan(320);
  });

  it("resumo do casamento leva as respostas para o atendente", () => {
    const message = publicOrderWhatsappMessage({
      storeName: "Doces da Ana",
      customerName: "Maria",
      eventLabel: "Casamento / personalizado",
      whenLabel: "20/12/2026 19:00",
      guestsCount: 120,
      linesLabel: [],
      answers: {
        cakeFloors: "3 andares",
        flavors: "Sabor A",
        colorsTheme: "Branco e dourado",
        wantsSweets: true,
        inspirationPhotoUrl: "https://exemplo.com/foto.jpg",
      },
      needsHuman: true,
    });
    expect(message).toContain("Convidados: 120");
    expect(message).toContain("Andares: 3 andares");
    expect(message).toContain("bolo + doces");
    expect(message).toContain("fechar os detalhes");
  });
});

describe("normalização das respostas da API", () => {
  it("aceita o contrato novo", () => {
    const data = normalizePublicStore({
      store: { name: "Loja", slug: "loja", segment: "CONFECTIONERY", whatsapp: "81999998888" },
      config: { enabled: true, welcomeMessage: "Oi!", depositPercent: 50 },
      items: [{ id: "1", name: "Kit", price: "150.5", options: [{ label: "Sabor A", priceDelta: 0, group: "Sabor" }] }],
      addons: [{ id: "a", label: "Topo", price: 30 }],
    });
    expect(data?.store.name).toBe("Loja");
    expect(data?.items[0].price).toBe(150.5);
    expect(data?.items[0].options[0].group).toBe("Sabor");
    expect(data?.addons[0].label).toBe("Topo");
  });

  it("aceita o formato antigo da vitrine /loja sem quebrar", () => {
    const data = normalizePublicStore({
      company: { tradeName: "Pizzaria", slug: "pizzaria", description: "Pizza boa" },
      products: [{ id: "p1", name: "Pizza", price: 60, category: "Pizzas" }],
    });
    expect(data?.store.name).toBe("Pizzaria");
    expect(data?.config.enabled).toBe(true);
    expect(data?.items[0].name).toBe("Pizza");
  });

  it("rastreio tolera campos alternativos e origem pública", () => {
    const tracking = normalizePublicTracking({
      code: "ABC123",
      status: "CONFIRMED",
      total: 200,
      depositPaid: 100,
      items: [{ description: "Kit", quantity: 1 }],
      store: { name: "Loja", slug: "loja" },
    });
    expect(tracking?.remaining).toBe(100);
    expect(tracking?.items[0].name).toBe("Kit");
    expect(isPublicOrderSource({ source: "PUBLIC_LINK" })).toBe(true);
    expect(isPublicOrderSource({ origin: "MANUAL" })).toBe(false);
    expect(isPublicOrderSource({})).toBe(false);
  });
});

describe("segurança e identidade das linhas do pedido público", () => {
  it("não agrupa observações diferentes", () => {
    expect(cartLineKey("p", [], "sem cebola")).not.toBe(cartLineKey("p", [], "com cebola"));
    expect(cartLineKey("p", [], "  ")).toBe(cartLineKey("p", []));
  });
  it("não permite guardar pedidos públicos e rastreamento em cache ou fila offline", () => {
    expect(isSensitivePath("/public/stores/pizzaria-demo-teste/orders")).toBe(true);
    expect(isSensitivePath("/public/orders/MNG-123")).toBe(true);
    expect(isSensitivePath("/public/stores/pizzaria-demo-teste")).toBe(false);
  });
});
