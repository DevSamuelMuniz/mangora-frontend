import { describe, expect, it } from "vitest";
import { anoNovoPreset, applyCampaignPreset, blackFridayPreset, christmasPreset, landingLayouts, normalizeSeasonalCampaign, switchLandingLayout } from "./marketing";
import { newYearContent } from "./marketing/new-year-content";

describe("landing layout library", () => {
  it("keeps independent texts and does not alter the promotion or its schedule", () => {
    const current = { ...blackFridayPreset, headline: "Minha Black Friday", discountPercent: 25, discountMonths: 2, startsAt: "2026-11-25T03:00:00Z", endsAt: "2026-12-01T03:00:00Z" };
    const standard = { theme: "standard" as const, headline: "Minha LP original", description: "Uma descrição original", ctaLabel: "Testar agora" };
    const original = switchLandingLayout(current, "standard", standard);
    expect(original).toMatchObject({ ...standard, discountPercent: 25, discountMonths: 2, startsAt: current.startsAt, endsAt: current.endsAt });
    const back = switchLandingLayout(original, "black-friday", { ...standard, theme: "black-friday" });
    expect(back.headline).toBe("Minha Black Friday");
    const again = switchLandingLayout(back, "standard", { ...standard, headline: "Outro padrão" });
    expect(again.headline).toBe(standard.headline);
    expect(switchLandingLayout(again, "standard", standard)).toBe(again);
  });
  it("keeps Christmas archived and adds the New Year 20% preset for 3 months on every paid plan", () => {
    expect(landingLayouts).toContain("christmas");
    expect(landingLayouts).toContain("new-year");
    expect(christmasPreset).toMatchObject({ theme: "christmas", discountPercent: 25, discountMonths: 3 });
    expect(anoNovoPreset).toMatchObject({
      theme: "new-year", campaignName: "Ano Novo Mangora", promotionEnabled: true,
      discountPercent: 20, discountMonths: 3, eligiblePlans: ["START", "BUSINESS", "PREMIUM"],
    });
    // Start R$ 60, Business R$ 129/loja, Premium R$ 249/loja, em centavos.
    const discounted = [6000, 12900, 24900].map(cents => Math.round(cents * (100 - anoNovoPreset.discountPercent) / 100));
    expect(discounted).toEqual([4800, 10320, 19920]);
    expect(anoNovoPreset.commercialRules).toContain("7 dias grátis sem cartão");
    expect(anoNovoPreset.commercialRules).toContain("o Start não inclui esses recursos");
    expect(JSON.stringify(anoNovoPreset)).not.toMatch(/natal|christmas|navidad/i);
    for (const locale of ["pt-BR", "en-US", "es-ES"] as const) {
      expect(JSON.stringify(newYearContent(locale))).not.toMatch(/natal|christmas|navidad|presente de natal/i);
    }
  });

  it("switches between archived Christmas and New Year keeping each draft", () => {
    const christmas = { ...christmasPreset, headline: "Meu Natal guardado" };
    const draft = { theme: "new-year" as const, headline: anoNovoPreset.headline, description: anoNovoPreset.description, ctaLabel: anoNovoPreset.ctaLabel };
    const newYear = switchLandingLayout(christmas, "new-year", draft);
    expect(newYear.theme).toBe("new-year");
    const back = switchLandingLayout(newYear, "christmas", { ...draft, theme: "christmas" });
    expect(back.headline).toBe("Meu Natal guardado");
  });
});

describe("seasonal campaign coherence (produção 27/12/2026)", () => {
  const mixed = {
    ...christmasPreset,
    campaignName: "Ano Novo Mangora",
    bannerText: "20% de desconto em todos os planos pagos por 3 meses",
    commercialRules: anoNovoPreset.commercialRules,
    discountPercent: 20,
  };
  it("config mista Natal/Ano Novo renderiza Ano Novo coerente, sem prometer 25%", () => {
    const normalized = normalizeSeasonalCampaign(mixed);
    expect(normalized.theme).toBe("new-year");
    expect(normalized.headline).toBe(anoNovoPreset.headline);
    expect(normalized.ctaLabel).toBe(anoNovoPreset.ctaLabel);
    expect(JSON.stringify(normalized)).not.toMatch(/natal|25%/i);
    expect(normalized.discountPercent).toBe(20);
  });
  it("config sazonal coerente passa intacta", () => {
    expect(normalizeSeasonalCampaign(anoNovoPreset)).toBe(anoNovoPreset);
    expect(normalizeSeasonalCampaign(christmasPreset)).toBe(christmasPreset);
  });
  it("preset troca tema e textos juntos, mesmo com config mista ou tema já igual", () => {
    const texts = { headline: anoNovoPreset.headline, description: anoNovoPreset.description, ctaLabel: anoNovoPreset.ctaLabel, campaignName: "Ano Novo Mangora", bannerText: anoNovoPreset.bannerText!, commercialRules: anoNovoPreset.commercialRules! };
    const applied = applyCampaignPreset(mixed, anoNovoPreset, texts);
    expect(applied).toMatchObject({ theme: "new-year", headline: anoNovoPreset.headline, discountPercent: 20, discountMonths: 3 });
    expect(JSON.stringify({ ...applied, layoutDrafts: undefined })).not.toMatch(/natal|25%/i);
    expect(applied.layoutDrafts?.find(draft => draft.theme === "christmas")?.headline).toBe(christmasPreset.headline);
    const again = applyCampaignPreset({ ...applied, headline: christmasPreset.headline }, anoNovoPreset, texts);
    expect(again.headline).toBe(anoNovoPreset.headline);
  });
});
