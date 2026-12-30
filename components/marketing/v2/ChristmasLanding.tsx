import Link from "next/link";
import { Check, Gift, Star } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { LandingConfig } from "@/lib/marketing";
import type { LandingCopy } from "@/lib/marketing/landing-content";
import { christmasContent } from "@/lib/marketing/christmas-content";
import { WHATSAPP_URL } from "@/lib/marketing/landing-content";
import LandingBody from "./LandingBody";
import LandingHeroActions from "./LandingHeroActions";
import { ProductImage } from "./LandingSections";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";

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
  const experience = landingExperienceCopy(locale);
  const offer = experience.offer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths));
  const useCampaignText = locale.startsWith("pt");
  const faq = { ...copy.faq, items: [[christmas.question, christmas.answer.replace("{percent}", String(campaign.discountPercent)).replace("{months}", String(campaign.discountMonths))] as [string, string], ...copy.faq.items] };
  return <>
    <aside className="xmas-banner" aria-label={useCampaignText && campaign.campaignName || christmas.name}>
      <div className="lp2-container"><Gift size={18} aria-hidden="true" /><p><strong>{useCampaignText && campaign.campaignName || christmas.name}</strong><span>{useCampaignText && campaign.bannerText || offer}</span></p><a href="#planos">{useCampaignText && campaign.ctaLabel || christmas.choose}</a></div>
    </aside>
    <section id="inicio" className="xmas-hero lp2-refined-hero">
      <PineBranch className="xmas-pine--corner" />
      <div className="lp2-container xmas-hero__grid">
        <div className="xmas-hero__copy">
          <p className="xmas-occasion"><Star size={17} aria-hidden="true" />{christmas.gift}</p>
          <h1>{useCampaignText ? campaign.headline : `${copy.hero.title} ${copy.hero.accent}`}</h1>
          <p className="xmas-lead">{copy.hero.description}</p>
          <LandingHeroActions locale={locale} start={copy.nav.start} />
          <p className="xmas-micro"><Check size={17} aria-hidden="true" />{copy.hero.micro}</p>
        </div>
        <div className="lp2-hero__product"><ProductImage caption={experience.heroProof} priority /></div>
      </div>
    </section>
    <LandingBody copy={{ ...copy, faq, pricing: { ...copy.pricing, copy: useCampaignText ? campaign.description : copy.pricing.copy } }} campaign={campaign} locale={locale} />
    <section id="contato" className="lp2-section lp2-closing xmas-closing"><PineBranch className="xmas-pine--closing" /><div className="lp2-container"><div><Gift className="xmas-closing__gift" size={36} aria-hidden="true" /><h2>{christmas.closing}</h2><p>{christmas.closingCopy}</p><div className="lp2-actions"><Link href="/cadastro" className="lp2-button">{copy.nav.start}</Link><a href={WHATSAPP_URL} className="lp2-button lp2-button--light" target="_blank" rel="noopener noreferrer">{copy.closing.contact}</a></div></div><div className="xmas-closing__seal" aria-hidden="true"><Star /><span>Mangora</span><strong>{campaign.discountPercent}%</strong><span>{christmas.name}</span></div></div></section>
  </>;
}
