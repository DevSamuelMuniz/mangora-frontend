import type { SubscriptionPlan } from "@/types/subscription";

/**
 * Catálogo canônico de planos (fonte única).
 *
 * Fase 6/7: antes havia duas listas duplicadas — `lib/plans.ts` (landing) e
 * `components/subscription/subscription-data.ts` (painel). Agora o catálogo
 * completo vive aqui (usado pelo painel/Asaas) e a landing usa uma visão
 * derivada (`marketingPlans`), sem duplicar nome/preço/descrição/features.
 *
 * Decisão de 2026-12-16: não existe plano Free. Start, Business e Premium
 * começam com 7 dias grátis sem cartão; depois vale a mensalidade do plano.
 * Contas legadas FREE do backend são exibidas como teste/Start na UI.
 *
 * Decisão de 2026-12-27: link público de pedido/orçamento e tudo de WhatsApp
 * só do Business para cima; Start não tem (dito explicitamente na lista).
 * Encomendas/pedidos programados internos valem em todos os planos.
 * Assistente de cadastro (texto/voz/foto com OCR local) também vale em
 * todos os planos; a camada de IA opcional não é prometida na landing.
 */
export const subscriptionPlans: SubscriptionPlan[] = [
    {
        id: "start",
        name: "Start",
        price: 60,
        description: "Para o negócio de uma loja com equipe pequena.",
        features: [
            "7 dias grátis sem cartão",
            "1 dono e 2 funcionários",
            "1 loja",
            "PDV e vendas no balcão, com caixa do dia",
            "Pedidos e acompanhamento da operação",
            "Encomendas e pedidos programados na agenda interna",
            "Sem link público de pedido/orçamento e sem WhatsApp (recursos do Business para cima)",
            "Produtos ou serviços, categorias e estoque",
            "Assistente de cadastro por texto ou foto do cardápio/lista, com conferência antes de salvar",
            "Clientes com histórico de compras",
            "Financeiro e relatórios do negócio",
            "Compras, fornecedores e etiquetas, conforme o segmento",
            "Restaurante: montador de itens (pizza, hambúrguer, sushi, almoço), delivery/mesa e cozinha (KDS)",
            "Salão: serviços e profissionais; assistência: peças e técnicos",
            "Loja: etiquetas e transferências; mercado: PDV rápido",
        ],
    },
    {
        id: "business",
        name: "Business",
        price: 129,
        description: "Para quem tem mais gente e mais de uma loja.",
        highlighted: true,
        features: [
            "7 dias grátis sem cartão",
            "2 donos e 5 funcionários",
            "Até 3 lojas, R$ 129/mês por loja",
            "PDV e vendas no balcão, com caixa do dia",
            "Pedidos e acompanhamento da operação",
            "Encomendas e pedidos programados, com sinal, restante e comanda",
            "Link público de pedido e orçamento: o cliente pede pelo celular, sem baixar aplicativo",
            "Aviso ao dono por notificação e e-mail a cada pedido do link",
            "WhatsApp: contato do cliente, mensagens prontas e módulo automático opcional",
            "Produtos ou serviços, categorias e estoque",
            "Assistente de cadastro por texto ou foto do cardápio/lista, com conferência antes de salvar",
            "Clientes com histórico de compras",
            "Financeiro e relatórios do negócio",
            "Compras, fornecedores e etiquetas, conforme o segmento",
            "Restaurante: montador de itens (pizza, hambúrguer, sushi, almoço), delivery/mesa e cozinha (KDS)",
            "Salão: serviços e profissionais; assistência: peças e técnicos",
            "Loja: etiquetas e transferências; mercado: PDV rápido",
        ],
    },
    {
        id: "premium",
        name: "Premium",
        price: 249,
        description: "Para equipes maiores e até cinco lojas.",
        features: [
            "7 dias grátis sem cartão",
            "3 donos e 10 funcionários",
            "Até 5 lojas, R$ 249/mês por loja",
            "PDV e vendas no balcão, com caixa do dia",
            "Pedidos e acompanhamento da operação",
            "Encomendas e pedidos programados, com sinal, restante e comanda",
            "Link público de pedido e orçamento: o cliente pede pelo celular, sem baixar aplicativo",
            "Aviso ao dono por notificação e e-mail a cada pedido do link",
            "WhatsApp: contato do cliente, mensagens prontas e módulo automático opcional",
            "Produtos ou serviços, categorias e estoque",
            "Assistente de cadastro por texto ou foto do cardápio/lista, com conferência antes de salvar",
            "Clientes com histórico de compras",
            "Financeiro e relatórios do negócio",
            "Compras, fornecedores e etiquetas, conforme o segmento",
            "Restaurante: montador de itens (pizza, hambúrguer, sushi, almoço), delivery/mesa e cozinha (KDS)",
            "Salão: serviços e profissionais; assistência: peças e técnicos",
            "Loja: etiquetas e transferências; mercado: PDV rápido",
        ],
    },
    {
        id: "enterprise",
        name: "Enterprise",
        price: null,
        description: "Uma solução personalizada para grandes operações.",
        features: [
            "Donos, funcionários e lojas a combinar",
            "PDV e vendas no balcão, com caixa do dia",
            "Pedidos e acompanhamento da operação",
            "Encomendas e pedidos programados, com sinal, restante e comanda",
            "Link público de pedido e orçamento: o cliente pede pelo celular, sem baixar aplicativo",
            "Aviso ao dono por notificação e e-mail a cada pedido do link",
            "WhatsApp: contato do cliente, mensagens prontas e módulo automático opcional",
            "Produtos ou serviços, categorias e estoque",
            "Assistente de cadastro por texto ou foto do cardápio/lista, com conferência antes de salvar",
            "Clientes com histórico de compras",
            "Financeiro e relatórios do negócio",
            "Compras, fornecedores e etiquetas, conforme o segmento",
            "Restaurante: montador de itens (pizza, hambúrguer, sushi, almoço), delivery/mesa e cozinha (KDS)",
            "Salão: serviços e profissionais; assistência: peças e técnicos",
            "Loja: etiquetas e transferências; mercado: PDV rápido",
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
