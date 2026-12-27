import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowDownRight, Check, UserRoundPlus } from "lucide-react";
import { getTranslator } from "@/i18n/server";
import { publicMetadata } from "@/lib/seo";
import { buildBrandGraph } from "@/lib/brand";
import { API_BASE_URL } from "@/lib/api/config";
import { normalizeSeasonalCampaign, type LandingConfig } from "@/lib/marketing";
import { landingContent } from "@/lib/marketing/landing-content";
import ConversionTracking from "@/components/marketing/ConversionTracking";
import LandingHeader from "@/components/marketing/v2/LandingHeader";
import LandingFooter from "@/components/marketing/v2/LandingFooter";
import ProductDemo from "@/components/marketing/v2/ProductDemo";
import LandingPricing from "@/components/marketing/v2/LandingPricing";
import ChristmasLanding from "@/components/marketing/v2/ChristmasLanding";
import NewYearLanding from "@/components/marketing/v2/NewYearLanding";
import OnboardingVideo from "@/components/marketing/v2/OnboardingVideo";
import { ClosingSection, FaqSection, FeatureSections, FlowSection, ProblemSection, ProductImage, SegmentsSection, StepsSection, TrustSection } from "@/components/marketing/v2/LandingSections";
import "./landing-v2.css";
import "./landing-christmas.css";
import "./landing-new-year.css";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getTranslator(); const copy = landingContent(locale);
  return publicMetadata("/", locale, `Mangora — ${copy.hero.title} ${copy.hero.accent}`, copy.hero.description);
}
export default async function Home() {
  const { locale } = await getTranslator(); const copy = landingContent(locale);
  const fetched: LandingConfig | null = await fetch(`${API_BASE_URL}/marketing/landing`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(5000) }).then(response => response.ok ? response.json() as Promise<LandingConfig> : null).catch(() => null);
  const campaign = fetched ? normalizeSeasonalCampaign(fetched) : null;
  const active = !!campaign?.promotionActive;
  const christmas = active && campaign?.theme === "christmas";
  const newYear = active && campaign?.theme === "new-year";
  const institutional = !campaign || campaign.theme === "black-friday" || campaign.theme === "christmas" || campaign.theme === "new-year";
  const graph = buildBrandGraph(locale, copy.hero.description, copy.faq.items.map(([question, answer]) => ({ question, answer })));
  return <div className={`lp2 lp2-layout-${campaign?.theme ?? "standard"} ${christmas ? "lp2-christmas" : ""} ${newYear ? "lp2-new-year" : ""}`} data-layout={active ? campaign?.theme : institutional ? "standard" : campaign?.theme ?? "standard"}>
    <a className="lp2-skip" href="#conteudo">{copy.nav.skip}</a><LandingHeader copy={copy.nav} /><ConversionTracking />
    {active && campaign && !christmas && !newYear && <aside className="lp2-campaign-banner" aria-label={campaign.campaignName || "Mangora"}><div className="lp2-container"><span>{campaign.campaignName || (campaign.theme === "black-friday" ? "BLACK FRIDAY MANGORA" : "MANGORA")}</span><p>{campaign.bannerText || campaign.headline} <strong>{campaign.discountPercent}% OFF</strong></p><a href="#planos">{campaign.ctaLabel}<ArrowRight aria-hidden="true" className="size-4" /></a></div></aside>}
    <main id="conteudo"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />
      {christmas && campaign ? <ChristmasLanding copy={copy} campaign={campaign} locale={locale} /> : newYear && campaign ? <NewYearLanding copy={copy} campaign={campaign} locale={locale} /> : <>
      <section id="inicio" className="lp2-hero"><div className="lp2-container lp2-hero__grid"><div className="lp2-hero__copy"><p className="lp2-eyebrow">{copy.hero.eyebrow}</p><h1>{institutional ? <>{copy.hero.title}<br /><span>{copy.hero.accent}</span></> : campaign.headline}</h1><p className="lp2-lead">{institutional ? copy.hero.description : campaign.description}</p><div className="lp2-actions"><Link href="/cadastro" className="lp2-button"><UserRoundPlus aria-hidden="true" className="size-4" />{copy.nav.start}<ArrowRight aria-hidden="true" className="size-4" /></Link><a href="#planos" className="lp2-text-link">{active && campaign ? campaign.ctaLabel : copy.hero.plans}<ArrowRight aria-hidden="true" className="size-4" /></a></div><p className="lp2-hero__micro"><Check aria-hidden="true" className="size-4" />{copy.hero.micro}</p>{active && campaign && <a href="#planos" className="lp2-hero__offer"><strong>{campaign.discountPercent}% OFF</strong><span>{campaign.discountMonths} {locale.startsWith("pt") ? "meses nos planos elegíveis" : locale === "es-ES" ? "meses en planes elegibles" : "months on eligible plans"}</span><ArrowRight aria-hidden="true" className="size-4" /></a>}</div><div className="lp2-hero__product"><span className="lp2-hero__chip lp2-hero__chip--trial" aria-hidden="true">7 dias grátis · sem cartão</span><span className="lp2-hero__chip lp2-hero__chip--modules" aria-hidden="true">PDV · Estoque · Financeiro</span><ProductImage caption={copy.hero.caption} priority /><p className="lp2-hero__note">{copy.hero.note}<ArrowDownRight aria-hidden="true" className="size-5" /></p></div></div></section>
      <OnboardingVideo locale={locale} campaign={campaign} />
      <div className="lp2-marquee" aria-hidden="true"><div className="lp2-marquee__track">{[...copy.demo.modules, ...copy.segments.names, ...copy.demo.modules, ...copy.segments.names].map((item, i) => <span key={i}>{item}<i>✦</i></span>)}</div></div><ProblemSection copy={copy.problem} /><ProductDemo copy={copy.demo} /><FlowSection copy={copy.flow} /><FeatureSections copy={copy.features} caption={copy.hero.caption} labels={copy.demo.modules} /><SegmentsSection copy={copy.segments} /><StepsSection copy={copy.steps} /><LandingPricing copy={copy.pricing} campaign={campaign} locale={locale} /><TrustSection copy={copy.trust} locale={locale} /><FaqSection copy={copy.faq} /><ClosingSection copy={copy.closing} start={copy.nav.start} campaign={campaign} />
      </>}
    </main><LandingFooter copy={copy.footer} nav={copy.nav} locale={locale} />
  </div>;
}
