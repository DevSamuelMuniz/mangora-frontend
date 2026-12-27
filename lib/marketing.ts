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

type SeasonalTheme = "christmas" | "new-year";
const seasonalPresets: Record<SeasonalTheme, LandingConfig> = { christmas: christmasPreset, "new-year": anoNovoPreset };
const occasionOf = (text: string): SeasonalTheme | null =>
  /ano novo|new year|año nuevo/i.test(text) ? "new-year" : /natal|christmas|navidad/i.test(text) ? "christmas" : null;
const percentIn = (text?: string) => { const match = text?.match(/(\d{1,2})\s*%/); return match ? Number(match[1]) : null; };
const withOfferNumbers = (text: string, config: LandingConfig) => text
  .replace(/\d{1,2}\s*%/, `${config.discountPercent}%`)
  .replace(/\b\d+\s+(meses|months|mes)\b/i, `${config.discountMonths} $1`);

/**
 * A config salva pode misturar ocasiões (ex.: tema/textos de Natal com nome,
 * banner e 20% de Ano Novo, como aconteceu em produção em 27/12/2026).
 * Preço exibido tem que ser verdade: se nome/banner apontam uma ocasião e
 * tema/textos apontam outra, ou algum texto promete percentual diferente do
 * desconto ativo, a landing renderiza o preset coerente da ocasião nomeada,
 * com o percentual/meses reais da config. Config coerente passa intacta.
 */
export function normalizeSeasonalCampaign(config: LandingConfig): LandingConfig {
  if (config.theme !== "christmas" && config.theme !== "new-year") return config;
  const named = occasionOf(`${config.campaignName ?? ""} ${config.bannerText ?? ""}`);
  const target: SeasonalTheme = named ?? config.theme;
  const texts = `${config.headline} ${config.description} ${config.ctaLabel}`;
  const wrongOccasion = occasionOf(texts) !== null && occasionOf(texts) !== target;
  const wrongPercent = [config.description, config.bannerText, config.commercialRules]
    .some(text => percentIn(text) !== null && percentIn(text) !== config.discountPercent);
  if (target === config.theme && !wrongOccasion && !wrongPercent) return config;
  const preset = seasonalPresets[target];
  return {
    ...config,
    theme: target,
    headline: preset.headline,
    description: withOfferNumbers(preset.description, config),
    ctaLabel: preset.ctaLabel,
    campaignName: occasionOf(config.campaignName ?? "") === target ? config.campaignName : preset.campaignName,
    bannerText: withOfferNumbers(preset.bannerText ?? "", config),
    commercialRules: occasionOf(config.commercialRules ?? "") === target || !occasionOf(config.commercialRules ?? "")
      ? config.commercialRules : preset.commercialRules,
  };
}

/**
 * Aplica um preset sazonal inteiro: tema, textos, nome, banner, regras,
 * percentual e meses trocam juntos, mesmo se o tema já for o do preset
 * (config mista não pode sobreviver ao clique em "Usar Ano Novo").
 * O rascunho da ocasião anterior fica guardado em layoutDrafts.
 */
export function applyCampaignPreset(
  config: LandingConfig,
  preset: LandingConfig,
  texts: { headline: string; description: string; ctaLabel: string; campaignName: string; bannerText: string; commercialRules: string },
): LandingConfig {
  const switched = switchLandingLayout(config, preset.theme, { theme: preset.theme, headline: texts.headline, description: texts.description, ctaLabel: texts.ctaLabel });
  const drafts = new Map((switched.layoutDrafts ?? []).map(draft => [draft.theme, draft]));
  if (config.theme !== preset.theme) drafts.set(config.theme, layoutDraft(config));
  drafts.set(preset.theme, { theme: preset.theme, headline: texts.headline, description: texts.description, ctaLabel: texts.ctaLabel });
  return { ...switched, ...preset, ...texts, layoutDrafts: Array.from(drafts.values()) };
}
