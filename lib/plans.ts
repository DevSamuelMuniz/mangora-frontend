import type { SubscriptionPlan } from "@/types/subscription";

/**
 * Catálogo canônico de planos (fonte única).
 *
 * Fase 6/7: antes havia duas listas duplicadas — `lib/plans.ts` (landing) e
 * `components/subscription/subscription-data.ts` (painel). Agora o catálogo
 * completo vive aqui (usado pelo painel/Asaas) e a landing usa uma visão
 * derivada (`marketingPlans`), sem duplicar nome/preço/descrição/features.
 */
export const subscriptionPlans: SubscriptionPlan[] = [
    {
        id: "free",
        name: "Free",
        price: 0,
        description: "Para começar a organizar, sem pagar nada.",
        features: [
            "7 dias de Start grátis ao criar a conta, sem cartão",
            "1 dono e 1 funcionário",
            "1 loja",
            "Módulos do seu segmento: PDV, pedidos, estoque, financeiro, clientes e relatórios",
        ],
    },
    {
        id: "start",
        name: "Start",
        price: 60,
        description: "Para o negócio de uma loja com equipe pequena.",
        features: [
            "1 dono e 2 funcionários",
            "1 loja",
            "Módulos do seu segmento: PDV, pedidos, estoque, financeiro, clientes e relatórios",
            "Restaurante: montador de pizza, delivery/mesa e cozinha (KDS)",
        ],
    },
    {
        id: "business",
        name: "Business",
        price: 129,
        description: "Para quem tem mais gente e mais de uma loja.",
        highlighted: true,
        features: [
            "2 donos e 5 funcionários",
            "Até 3 lojas, R$ 129/mês por loja",
            "Módulos do seu segmento: PDV, pedidos, estoque, financeiro, clientes e relatórios",
            "Restaurante: montador de pizza, delivery/mesa e cozinha (KDS)",
        ],
    },
    {
        id: "premium",
        name: "Premium",
        price: 249,
        description: "Para equipes maiores e até cinco lojas.",
        features: [
            "3 donos e 10 funcionários",
            "Até 5 lojas, R$ 249/mês por loja",
            "Módulos do seu segmento: PDV, pedidos, estoque, financeiro, clientes e relatórios",
            "Restaurante: montador de pizza, delivery/mesa e cozinha (KDS)",
        ],
    },
    {
        id: "enterprise",
        name: "Enterprise",
        price: null,
        description: "Uma solução personalizada para grandes operações.",
        features: [
            "Donos, funcionários e lojas a combinar",
            "Módulos do seu segmento, como nos demais planos",
            "Condições combinadas com a equipe comercial",
        ],
    },
];

/** Visão de marketing (landing): exclui Enterprise e expõe preço como texto de exibição. */
export type MarketingPlan = {
    id: Exclude<SubscriptionPlan["id"], "enterprise">;
    name: string;
    price: string;
    description: string;
    features: string[];
    featured?: boolean;
};

export const marketingPlans: MarketingPlan[] = subscriptionPlans
    .filter((plan) => plan.id !== "enterprise")
    .map((plan) => ({
        id: plan.id as MarketingPlan["id"],
        name: plan.name,
        price: String(plan.price),
        description: plan.description,
        features: plan.features,
        featured: plan.highlighted,
    }));

/** Preço do catálogo (BRL) exibido de imediato na landing, até a API regional responder. */
export function formatCatalogPrice(amountCents: number) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: amountCents % 100 === 0 ? 0 : 2 }).format(amountCents / 100);
}
