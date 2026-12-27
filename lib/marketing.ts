export const landingLayouts = ["standard", "showcase", "editorial", "black-friday", "christmas", "new-year"] as const;
export type LandingLayout = typeof landingLayouts[number];
export type LandingLayoutDraft = { theme: LandingLayout; headline: string; description: string; ctaLabel: string };

export type LandingConfig = {
  theme: LandingLayout;
  layoutDrafts?: LandingLayoutDraft[];
  promotionEnabled: boolean;
  promotionActive?: boolean;
  headline: string;
  description: string;
  ctaLabel: string;
  discountPercent: number;
  discountMonths: number;
  startsAt: string | null;
  endsAt: string | null;
  campaignName?: string;
  bannerText?: string;
  commercialRules?: string;
  eligiblePlans?: string[];
};

export function layoutDraft(config: LandingConfig): LandingLayoutDraft {
  return { theme: config.theme, headline: config.headline, description: config.description, ctaLabel: config.ctaLabel };
}

export function switchLandingLayout(config: LandingConfig, theme: LandingLayout, preset: LandingLayoutDraft): LandingConfig {
  if (config.theme === theme) return config;
  const drafts = new Map((config.layoutDrafts ?? []).map(draft => [draft.theme, draft]));
  drafts.set(config.theme, layoutDraft(config));
  const next = drafts.get(theme) ?? preset;
  return { ...config, ...next, theme, layoutDrafts: Array.from(drafts.values()) };
}

export const blackFridayPreset: LandingConfig = {
  theme: "black-friday", promotionEnabled: true,
  headline: "Sua loja no próximo nível. Pela metade do preço.",
  description: "PDV, estoque e financeiro juntos. Aproveite a Black Friday Mangora e organize sua loja com mais economia.",
  ctaLabel: "Quero aproveitar", discountPercent: 50, discountMonths: 3,
  startsAt: null, endsAt: null,
};

export const christmasPreset: LandingConfig = {
  theme: "christmas", promotionEnabled: true,
  campaignName: "Natal Mangora",
  headline: "Neste Natal, o presente é para o seu negócio.",
  description: "Mais vendas no balcão. Menos correria na gestão. Reúna PDV, estoque e financeiro no Mangora e aproveite 25% de desconto por 3 meses.",
  ctaLabel: "Quero meu presente de Natal",
  bannerText: "25% de desconto em todos os planos pagos por 3 meses",
  discountPercent: 25, discountMonths: 3,
  eligiblePlans: ["START", "BUSINESS", "PREMIUM"],
  commercialRules: "Oferta nos planos Start, Business e Premium, sobre a mensalidade, além dos 7 dias grátis sem cartão de todos os planos. Enterprise sob consulta. Após 3 meses, o valor regular do plano volta a ser cobrado.",
  startsAt: null, endsAt: null,
};

export const anoNovoPreset: LandingConfig = {
  theme: "new-year", promotionEnabled: true,
  campaignName: "Ano Novo Mangora",
  headline: "Comece o ano com o negócio em ordem.",
  description: "Vendas, estoque e financeiro em um só lugar. Aproveite 20% de desconto por 3 meses e comece o ano com a gestão em dia.",
  ctaLabel: "Quero começar o ano assim",
  bannerText: "20% de desconto em todos os planos pagos por 3 meses",
  discountPercent: 20, discountMonths: 3,
  eligiblePlans: ["START", "BUSINESS", "PREMIUM"],
  commercialRules: "Oferta nos planos Start, Business e Premium, sobre a mensalidade, além dos 7 dias grátis sem cartão de todos os planos. Link público e WhatsApp a partir do Business; o Start não inclui esses recursos. Enterprise sob consulta. Após 3 meses, o valor regular do plano volta a ser cobrado.",
  startsAt: null, endsAt: null,
};
