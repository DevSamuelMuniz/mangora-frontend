import type { Metadata } from "next";
import { ArrowRight, Check } from "lucide-react";
import { getLocale } from "@/i18n/server";
import { publicMetadata } from "@/lib/seo";
import { buildBrandGraph } from "@/lib/brand";
import { API_BASE_URL } from "@/lib/api/config";
import { normalizeSeasonalCampaign, type LandingConfig } from "@/lib/marketing";
import { landingContent } from "@/lib/marketing/landing-content";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";
import ConversionTracking from "@/components/marketing/ConversionTracking";
import LandingHeader from "@/components/marketing/v2/LandingHeader";
import LandingFooter from "@/components/marketing/v2/LandingFooter";
import LandingBody from "@/components/marketing/v2/LandingBody";
import LandingHeroActions from "@/components/marketing/v2/LandingHeroActions";
import ChristmasLanding from "@/components/marketing/v2/ChristmasLanding";
import NewYearLanding from "@/components/marketing/v2/NewYearLanding";
import { ClosingSection, ProductImage } from "@/components/marketing/v2/LandingSections";
import "./landing-v2.css";
import "./landing-christmas.css";
import "./landing-new-year.css";
import "./landing-refinement.css";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return publicMetadata("/", locale, landingExperienceCopy(locale).seoTitle, landingContent(locale).hero.description);
}

export default async function Home() {
  const locale = await getLocale();
  const copy = landingContent(locale);
  const experience = landingExperienceCopy(locale);
  const fetched: LandingConfig | null = await fetch(`${API_BASE_URL}/marketing/landing`, {
    ...(process.env.NODE_ENV === "development" ? { cache: "no-store" } : { next: { revalidate: 60 } }),
    signal: AbortSignal.timeout(5000),
  }).then(response => response.ok ? response.json() as Promise<LandingConfig> : null).catch(() => null);
  const campaign = fetched ? normalizeSeasonalCampaign(fetched) : null;
  const active = campaign?.promotionActive === true;
  const seasonal = campaign?.theme === "christmas" || campaign?.theme === "new-year";
  const layout = campaign && (active || (!seasonal && campaign.theme !== "black-friday")) ? campaign.theme : "standard";
  const useCustomCopy = locale.startsWith("pt") && campaign?.theme === layout;
  const graph = buildBrandGraph(locale, copy.hero.description, copy.faq.items.map(([question, answer]) => ({ question, answer })));

  return (
    <div className={`lp2 lp2-layout-${layout} lp2-refined ${layout === "christmas" ? "lp2-christmas" : layout === "new-year" ? "lp2-new-year" : ""}`} data-layout={layout}>
      <a className="lp2-skip" href="#conteudo">{copy.nav.skip}</a>
      <LandingHeader copy={copy.nav} />
      <ConversionTracking layout={layout} />
      <main id="conteudo">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />
        {layout === "christmas" && campaign ? <ChristmasLanding copy={copy} campaign={campaign} locale={locale} /> :
          layout === "new-year" && campaign ? <NewYearLanding copy={copy} campaign={campaign} locale={locale} /> : <>
            {active && campaign && <aside className="lp2-campaign-banner" aria-label={campaign.campaignName || "Mangora"}>
              <div className="lp2-container">
                <span>{locale.startsWith("pt") ? campaign.campaignName || "Mangora" : "Mangora"}</span>
                <p>{locale.startsWith("pt") && campaign.bannerText || experience.offer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths))}</p>
                <a href="#planos">{locale.startsWith("pt") ? campaign.ctaLabel : experience.plans}<ArrowRight aria-hidden="true" className="size-4" /></a>
              </div>
            </aside>}
            <section id="inicio" className="lp2-hero lp2-refined-hero">
              <div className="lp2-container lp2-hero__grid">
                <div className="lp2-hero__copy">
                  <h1>{useCustomCopy && campaign?.headline ? campaign.headline : <>{copy.hero.title} <span>{copy.hero.accent}</span></>}</h1>
                  <p className="lp2-lead">{useCustomCopy && campaign?.description ? campaign.description : copy.hero.description}</p>
                  <LandingHeroActions locale={locale} start={copy.nav.start} />
                  <p className="lp2-hero__micro"><Check aria-hidden="true" className="size-4" />{copy.hero.micro}</p>
                </div>
                <div className="lp2-hero__product"><ProductImage caption={experience.heroProof} priority /></div>
              </div>
            </section>
            <LandingBody copy={copy} campaign={campaign} locale={locale} />
            <ClosingSection copy={copy.closing} start={copy.nav.start} campaign={campaign} />
          </>}
      </main>
      <LandingFooter copy={copy.footer} nav={copy.nav} locale={locale} />
    </div>
  );
}
