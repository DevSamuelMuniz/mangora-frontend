import { describe, expect, it } from "vitest";

import { marketingPlans, subscriptionPlans } from "./plans";

describe("subscriptionPlans (catálogo canônico)", () => {
    it("define os planos sem Free: Start/Business/Premium pagos e Enterprise sob consulta", () => {
        expect(subscriptionPlans.map((plan) => plan.id)).toEqual(["start", "business", "premium", "enterprise"]);
        expect(subscriptionPlans.find((plan) => plan.id === "enterprise")?.price).toBeNull();
        for (const plan of subscriptionPlans.filter((p) => p.id !== "enterprise")) {
            expect(plan.price).toBeGreaterThan(0);
            expect(plan.features.length).toBeGreaterThan(0);
        }
    });

    it("todo plano lista o núcleo geral e exemplos de todos os segmentos", () => {
        for (const plan of subscriptionPlans) {
            expect(plan.features).toContain("PDV e vendas no balcão, com caixa do dia");
            expect(plan.features).toContain("Financeiro e relatórios do negócio");
            expect(plan.features.some((f) => f.startsWith("Restaurante:"))).toBe(true);
            expect(plan.features.some((f) => f.startsWith("Salão:"))).toBe(true);
            expect(plan.features.some((f) => f.startsWith("Loja:"))).toBe(true);
        }
    });

    it("marca apenas Business como destacado", () => {
        expect(subscriptionPlans.filter((plan) => plan.highlighted).map((plan) => plan.id)).toEqual(["business"]);
    });

    it("mantém os limites comerciais dos planos", () => {
        const start = subscriptionPlans.find((plan) => plan.id === "start");
        const business = subscriptionPlans.find((plan) => plan.id === "business");
        const premium = subscriptionPlans.find((plan) => plan.id === "premium");
        expect(start?.price).toBe(60);
        expect(start?.features).toContain("1 dono e 2 funcionários");
        expect(start?.features).toContain("1 loja");
        expect(business?.price).toBe(129);
        expect(business?.features).toContain("2 donos e 5 funcionários");
        expect(business?.features).toContain("Até 3 lojas, R$ 129/mês por loja");
        expect(premium?.price).toBe(249);
        expect(premium?.features).toContain("3 donos e 10 funcionários");
        expect(premium?.features).toContain("Até 5 lojas, R$ 249/mês por loja");
    });

    it("link público e WhatsApp só Business para cima; Start diz explicitamente que não tem", () => {
        const start = subscriptionPlans.find((plan) => plan.id === "start");
        expect(start?.features.some((f) => f.startsWith("Sem link público"))).toBe(true);
        expect(start?.features.some((f) => f.startsWith("Link público de pedido"))).toBe(false);
        for (const plan of subscriptionPlans.filter((p) => p.id !== "start")) {
            expect(plan.features.some((f) => f.startsWith("Link público de pedido")), plan.id).toBe(true);
            expect(plan.features.some((f) => f.startsWith("WhatsApp:")), plan.id).toBe(true);
            expect(plan.features.some((f) => f.startsWith("Aviso ao dono")), plan.id).toBe(true);
        }
        // Encomendas internas em todos os planos.
        for (const plan of subscriptionPlans) {
            expect(plan.features.some((f) => f.startsWith("Encomendas")), plan.id).toBe(true);
        }
    });

    it("Start, Business e Premium começam com 7 dias grátis sem cartão", () => {
        for (const plan of subscriptionPlans.filter((p) => p.id !== "enterprise")) {
            expect(plan.features[0]).toBe("7 dias grátis sem cartão");
        }
    });
});

describe("marketingPlans (visão derivada da landing)", () => {
    it("deriva os 3 planos públicos do catálogo canônico (sem Free e sem Enterprise)", () => {
        expect(marketingPlans.map((plan) => plan.name)).toEqual(["Start", "Business", "Premium"]);
    });

    it("preserva preço de exibição e destaque a partir da fonte única", () => {
        expect(marketingPlans.find((plan) => plan.name === "Start")?.price).toBe("60");
        expect(marketingPlans.find((plan) => plan.name === "Business")?.featured).toBe(true);
    });
});
