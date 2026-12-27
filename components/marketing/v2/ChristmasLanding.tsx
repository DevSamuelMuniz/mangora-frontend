import Link from "next/link";
import { Check, Gift, UserRoundPlus, Sparkles, Star } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { LandingConfig } from "@/lib/marketing";
import type { LandingCopy } from "@/lib/marketing/landing-content";
import { christmasContent } from "@/lib/marketing/christmas-content";
import { WHATSAPP_URL } from "@/lib/marketing/landing-content";
import OnboardingVideo from "./OnboardingVideo";
import ProductDemo from "./ProductDemo";
import LandingPricing from "./LandingPricing";
import { FaqSection, FeatureSections, SegmentsSection, StepsSection, TrustSection } from "./LandingSections";

/** Static, code-native evergreen illustration; no external media or animation. */
function PineBranch({ className = "" }: { className?: string }) {
  return <svg className={`xmas-pine ${className}`} viewBox="0 0 300 160" fill="none" aria-hidden="true">
    <path d="M12 148 285 12" stroke="currentColor" strokeWidth="3" />
    {Array.from({ length: 12 }, (_, i) => {
      const x = 30 + i * 21; const y = 139 - i * 10.5;
      return <g key={i} stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={`M${x} ${y}l-8 -44m8 44 31 17M${x + 6} ${y - 3}l1 -35m-1 35 29 9`} /></g>;
    })}
  </svg>;
}

export default function ChristmasLanding({ copy, campaign, locale }: { copy: LandingCopy; campaign: LandingConfig; locale: Locale }) {
  const christmas = christmasContent(locale);
  const period = christmas.period.replace("{months}", String(campaign.discountMonths));
  const allPlans = ["START", "BUSINESS", "PREMIUM"].every(plan => (campaign.eligiblePlans ?? ["START", "BUSINESS", "PREMIUM"]).includes(plan));
  const planNames = (campaign.eligiblePlans ?? ["START", "BUSINESS", "PREMIUM"]).map(plan => plan[0] + plan.slice(1).toLowerCase()).join(" · ");
  const offerText = `${campaign.discountPercent}% ${christmas.discount} ${period}`;
  const faq = { ...copy.faq, items: [[christmas.question, christmas.answer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths))] as [string, string], ...copy.faq.items] };
  return <>
    <aside className="xmas-banner" aria-label={campaign.campaignName || christmas.name}>
      <div className="lp2-container"><Gift size={18} aria-hidden="true" /><p><strong>{campaign.campaignName || christmas.name}</strong><span>{campaign.bannerText || offerText}</span></p><a href="#planos">{christmas.choose}</a></div>
    </aside>
    <section id="inicio" className="xmas-hero">
      <PineBranch className="xmas-pine--corner" />
      <div className="lp2-container xmas-hero__grid">
        <div className="xmas-hero__copy">
          <p className="xmas-occasion"><Star size={17} aria-hidden="true" />{christmas.gift}</p>
          <h1>{campaign.headline}</h1>
          <p className="xmas-lead">{campaign.description}</p>
          <div className="lp2-actions"><a className="lp2-button xmas-primary" href="#planos"><Gift size={19} aria-hidden="true" />{campaign.ctaLabel}</a><Link className="lp2-text-link" href="/cadastro"><UserRoundPlus size={16} aria-hidden="true" />{copy.nav.start}</Link></div>
          <p className="xmas-micro"><Check size={17} aria-hidden="true" />{copy.hero.micro}</p>
        </div>
        <div className="xmas-present">
          <Star className="xmas-star xmas-star--one" aria-hidden="true" /><Sparkles className="xmas-star xmas-star--two" aria-hidden="true" />
          <div className="xmas-present__bow" aria-hidden="true"><i /><i /></div>
          <div className="xmas-present__lid" aria-hidden="true" />
          <div className="xmas-present__box">
            <div className="xmas-present__ribbon" aria-hidden="true" />
            <div className="xmas-present__tag"><span className="xmas-present__hole" aria-hidden="true" /><span className="xmas-present__from">{christmas.name}</span><strong>{campaign.discountPercent}<span>%</span></strong><span className="xmas-present__discount">{christmas.discount}</span><span className="xmas-present__period">{period}</span></div>
          </div>
          <PineBranch className="xmas-pine--gift" />
          <p className="xmas-present__caption">{allPlans ? christmas.plans : copy.pricing.tag}<span>{planNames}</span></p>
        </div>
      </div>
    </section>
    <OnboardingVideo locale={locale} campaign={campaign} />
    <div className="xmas-ribbon"><div className="lp2-container">{christmas.ribbon.map(item => <span key={item}><Star size={16} aria-hidden="true" />{item}</span>)}</div></div>
    <ProductDemo copy={{ ...copy.demo, title: christmas.demoTitle }} />
    <FeatureSections copy={{ ...copy.features, title: christmas.features }} caption={copy.hero.caption} labels={copy.demo.modules} />
    <section className="xmas-offer-strip"><div className="lp2-container"><Gift aria-hidden="true" /><p><strong>{offerText}</strong><span>{christmas.featureCopy}</span></p><a className="lp2-button" href="#planos">{christmas.choose}</a></div></section>
    <SegmentsSection copy={copy.segments} /><StepsSection copy={copy.steps} />
    <LandingPricing copy={{ ...copy.pricing, title: christmas.pricingTitle, copy: `${offerText}. ${planNames}.`, start: christmas.choose }} campaign={campaign} locale={locale} />
    <TrustSection copy={copy.trust} locale={locale} /><FaqSection copy={faq} />
    <section id="contato" className="lp2-section lp2-closing xmas-closing"><PineBranch className="xmas-pine--closing" /><div className="lp2-container"><div><Gift className="xmas-closing__gift" size={36} aria-hidden="true" /><h2>{christmas.closing}</h2><p>{christmas.closingCopy}</p><p className="lp2-closing__offer">{offerText}</p><div className="lp2-actions"><Link href="/cadastro" className="lp2-button">{copy.nav.start}</Link><a href={WHATSAPP_URL} className="lp2-button lp2-button--light" target="_blank" rel="noopener noreferrer">{copy.closing.contact}</a></div></div><div className="xmas-closing__seal" aria-hidden="true"><Star /><span>Mangora</span><strong>{campaign.discountPercent}%</strong><span>{christmas.name}</span></div></div></section>
  </>;
}
