import Link from "next/link";
import { Check, Sparkles, UserRoundPlus } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { LandingConfig } from "@/lib/marketing";
import type { LandingCopy } from "@/lib/marketing/landing-content";
import { newYearContent } from "@/lib/marketing/new-year-content";
import { WHATSAPP_URL } from "@/lib/marketing/landing-content";
import OnboardingVideo from "./OnboardingVideo";
import ProductDemo from "./ProductDemo";
import LandingPricing from "./LandingPricing";
import { FaqSection, FeatureSections, ProductImage, SegmentsSection, StepsSection, TrustSection } from "./LandingSections";

/** Discreet champagne sparkles and thin arcs; decorative only, no confetti. */
function SparkleField({ className = "" }: { className?: string }) {
  return <svg className={`ny-sparkles ${className}`} viewBox="0 0 520 360" fill="none" aria-hidden="true">
    <path d="M-40 330C120 190 300 90 560 40" stroke="currentColor" strokeWidth="1" opacity=".45" />
    <path d="M-40 360C140 225 330 130 560 85" stroke="currentColor" strokeWidth="1" opacity=".25" />
    {[[70, 70, 14], [180, 42, 9], [320, 88, 12], [452, 52, 8], [498, 150, 11], [118, 168, 8], [402, 210, 7]].map(([x, y, s], i) => (
      <path key={i} d={`M${x} ${y - s}L${x + s * .22} ${y - s * .22}L${x + s} ${y}L${x + s * .22} ${y + s * .22}L${x} ${y + s}L${x - s * .22} ${y + s * .22}L${x - s} ${y}L${x - s * .22} ${y - s * .22}Z`} fill="currentColor" opacity={i % 2 ? .55 : .9} />
    ))}
    {[[140, 110], [262, 60], [372, 140], [470, 96], [64, 220]].map(([x, y], i) => <circle key={`d${i}`} cx={x} cy={y} r="2.2" fill="currentColor" opacity=".6" />)}
  </svg>;
}

export default function NewYearLanding({ copy, campaign, locale }: { copy: LandingCopy; campaign: LandingConfig; locale: Locale }) {
  const ny = newYearContent(locale);
  const period = ny.period.replace("{months}", String(campaign.discountMonths));
  const allPlans = ["START", "BUSINESS", "PREMIUM"].every(plan => (campaign.eligiblePlans ?? ["START", "BUSINESS", "PREMIUM"]).includes(plan));
  const planNames = (campaign.eligiblePlans ?? ["START", "BUSINESS", "PREMIUM"]).map(plan => plan[0] + plan.slice(1).toLowerCase()).join(" · ");
  const offerText = `${campaign.discountPercent}% ${ny.discount} ${period}`;
  const pricingCopy = ny.pricingCopy.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths));
  const faq = { ...copy.faq, items: [[ny.question, ny.answer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths))] as [string, string], ...copy.faq.items] };
  return <>
    <aside className="ny-banner" aria-label={campaign.campaignName || ny.name}>
      <div className="lp2-container"><Sparkles size={18} aria-hidden="true" /><p><strong>{campaign.campaignName || ny.name}</strong><span>{campaign.bannerText || offerText}</span></p><a href="#planos">{ny.choose}</a></div>
    </aside>
    <section id="inicio" className="ny-hero">
      <SparkleField className="ny-sparkles--hero" />
      <div className="lp2-container ny-hero__grid">
        <div className="ny-hero__copy">
          <p className="ny-occasion"><Sparkles size={17} aria-hidden="true" />{ny.occasion}</p>
          <h1>{campaign.headline}</h1>
          <p className="ny-lead">{campaign.description}</p>
          <div className="lp2-actions"><Link className="lp2-button ny-primary" href="/cadastro"><UserRoundPlus size={18} aria-hidden="true" />{copy.nav.start}</Link><a className="lp2-text-link" href="#planos">{campaign.ctaLabel}</a></div>
          <p className="ny-micro"><Check size={17} aria-hidden="true" />{copy.hero.micro}</p>
          <a href="#planos" className="ny-hero__offer"><strong>{campaign.discountPercent}% OFF</strong><span>{offerText} · {allPlans ? ny.plans : planNames}</span></a>
        </div>
        <div className="ny-hero__product">
          <ProductImage caption={copy.hero.caption} priority />
          <div className="ny-seal" aria-hidden="true"><span>{ny.name}</span><strong>{campaign.discountPercent}<small>%</small></strong><span>{ny.discount}</span><em>{period}</em></div>
          <p className="ny-hero__caption">{allPlans ? ny.plans : copy.pricing.tag}<span>{planNames}</span></p>
        </div>
      </div>
    </section>
    <OnboardingVideo locale={locale} campaign={campaign} />
    <div className="ny-ribbon"><div className="lp2-container">{ny.ribbon.map(item => <span key={item}><Sparkles size={16} aria-hidden="true" />{item}</span>)}</div></div>
    <ProductDemo copy={{ ...copy.demo, title: ny.demoTitle }} />
    <FeatureSections copy={{ ...copy.features, title: ny.features }} caption={copy.hero.caption} labels={copy.demo.modules} />
    <section className="ny-offer-strip"><div className="lp2-container"><Sparkles aria-hidden="true" /><p><strong>{offerText}</strong><span>{ny.featureCopy}</span></p><a className="lp2-button" href="#planos">{ny.choose}</a></div></section>
    <SegmentsSection copy={copy.segments} /><StepsSection copy={copy.steps} />
    <LandingPricing copy={{ ...copy.pricing, title: ny.pricingTitle, copy: pricingCopy, start: ny.choose }} campaign={campaign} locale={locale} />
    <TrustSection copy={copy.trust} locale={locale} /><FaqSection copy={faq} />
    <section id="contato" className="lp2-section lp2-closing ny-closing"><SparkleField className="ny-sparkles--closing" /><div className="lp2-container"><div><Sparkles className="ny-closing__sparkle" size={36} aria-hidden="true" /><h2>{ny.closing}</h2><p>{ny.closingCopy}</p><p className="lp2-closing__offer">{offerText}</p><div className="lp2-actions"><Link href="/cadastro" className="lp2-button">{copy.nav.start}</Link><a href={WHATSAPP_URL} className="lp2-button lp2-button--light" target="_blank" rel="noopener noreferrer">{copy.closing.contact}</a></div></div><div className="ny-closing__seal" aria-hidden="true"><Sparkles /><span>Mangora</span><strong>{campaign.discountPercent}%</strong><span>{ny.name}</span></div></div></section>
  </>;
}
