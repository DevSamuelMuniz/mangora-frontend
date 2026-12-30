import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { LandingConfig } from "@/lib/marketing";
import type { LandingCopy } from "@/lib/marketing/landing-content";
import { newYearContent } from "@/lib/marketing/new-year-content";
import { WHATSAPP_URL } from "@/lib/marketing/landing-content";
import LandingBody from "./LandingBody";
import LandingHeroActions from "./LandingHeroActions";
import { ProductImage } from "./LandingSections";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";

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
  const experience = landingExperienceCopy(locale);
  const offer = experience.offer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths));
  const useCampaignText = locale.startsWith("pt");
  const faq = { ...copy.faq, items: [[ny.question, ny.answer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths))] as [string, string], ...copy.faq.items] };
  return <>
    <aside className="ny-banner" aria-label={useCampaignText && campaign.campaignName || ny.name}>
      <div className="lp2-container"><Sparkles size={18} aria-hidden="true" /><p><strong>{useCampaignText && campaign.campaignName || ny.name}</strong><span>{useCampaignText && campaign.bannerText || offer}</span></p><a href="#planos">{useCampaignText && campaign.ctaLabel || ny.choose}</a></div>
    </aside>
    <section id="inicio" className="ny-hero lp2-refined-hero">
      <SparkleField className="ny-sparkles--hero" />
      <div className="lp2-container ny-hero__grid">
        <div className="ny-hero__copy">
          <p className="ny-occasion"><Sparkles size={17} aria-hidden="true" />{ny.occasion}</p>
          <h1>{useCampaignText ? campaign.headline : `${copy.hero.title} ${copy.hero.accent}`}</h1>
          <p className="ny-lead">{copy.hero.description}</p>
          <LandingHeroActions locale={locale} start={copy.nav.start} />
          <p className="ny-micro"><Check size={17} aria-hidden="true" />{copy.hero.micro}</p>
        </div>
        <div className="lp2-hero__product ny-hero__product"><ProductImage caption={experience.heroProof} priority /></div>
      </div>
    </section>
    <LandingBody copy={{ ...copy, faq, pricing: { ...copy.pricing, copy: useCampaignText ? campaign.description : copy.pricing.copy } }} campaign={campaign} locale={locale} />
    <section id="contato" className="lp2-section lp2-closing ny-closing"><SparkleField className="ny-sparkles--closing" /><div className="lp2-container"><div><Sparkles className="ny-closing__sparkle" size={36} aria-hidden="true" /><h2>{ny.closing}</h2><p>{ny.closingCopy}</p><div className="lp2-actions"><Link href="/cadastro" className="lp2-button">{copy.nav.start}</Link><a href={WHATSAPP_URL} className="lp2-button lp2-button--light" target="_blank" rel="noopener noreferrer">{copy.closing.contact}</a></div></div><div className="ny-closing__seal" aria-hidden="true"><Sparkles /><span>Mangora</span><strong>{campaign.discountPercent}%</strong><span>{ny.name}</span></div></div></section>
  </>;
}
