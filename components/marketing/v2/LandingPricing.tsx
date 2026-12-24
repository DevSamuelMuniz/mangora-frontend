import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import RegionalPlanPrice from "@/components/marketing/RegionalPlanPrice";
import MarketSelector from "@/components/marketing/MarketSelector";
import { formatCatalogPrice, marketingPlans, subscriptionPlans } from "@/lib/plans";
import { WHATSAPP_URL, type LandingCopy } from "@/lib/marketing/landing-content";
import type { LandingConfig } from "@/lib/marketing";
import { planPresentation } from "@/lib/marketing/plan-presentation";
import type { Locale } from "@/i18n/config";

export default function LandingPricing({ copy, campaign, locale }: { copy: LandingCopy["pricing"]; campaign: LandingConfig | null; locale: Locale }) {
  const active = !!campaign?.promotionActive;
  const eligible = campaign?.eligiblePlans ?? ["START", "BUSINESS", "PREMIUM"];
  const plans = marketingPlans.map(plan => planPresentation(plan, locale));
  // Regras de campanha salvas antes de 2026-12-16 podem citar o antigo Free;
  // a oferta pública atual não tem Free, então essa frase não é exibida.
  const commercialRules = campaign?.commercialRules?.split(/(?<=\.)\s+/).filter(sentence => !/\bfree\b/i.test(sentence)).join(" ");
  return <section id="planos" className="lp2-section lp2-pricing"><div className="lp2-container">
    <div className="lp2-pricing__heading"><div className="lp2-section-heading"><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2><p>{copy.copy}</p></div><MarketSelector /></div>
    <div className="lp2-plans">{plans.map(plan => <article key={plan.id} className={`lp2-plan ${plan.featured ? "lp2-plan--featured" : ""} ${plan.id === "start" ? "lp2-plan--start" : ""}`}>
      {plan.featured && <span className="lp2-plan__badge">{copy.recommended}</span>}<h3>{plan.name}</h3><span className={`lp2-plan__trial ${plan.id === "start" ? "lp2-plan__trial--highlight" : ""}`}>{copy.trial}</span><p className="lp2-plan__description">{plan.description}</p>
      <div className="lp2-plan__price"><RegionalPlanPrice planCode={plan.id.toUpperCase()} fallback={formatCatalogPrice(Number(plan.price) * 100)} fallbackAmountCents={Number(plan.price) * 100} promotion={active && eligible.includes(plan.id.toUpperCase()) && campaign ? { percent: campaign.discountPercent, months: campaign.discountMonths } : null} monthSuffix={copy.month} /></div>
      <Link href={`/cadastro?plan=${plan.id}`} data-plan={plan.id} className={`lp2-button ${plan.featured || plan.id === "start" ? "" : "lp2-button--outline"}`}>{copy.start}<ArrowRight aria-hidden="true" className="size-4" /></Link>
      <ul>{plan.features.map(feature => <li key={feature}><Check aria-hidden="true" className="size-4" />{feature}</li>)}</ul>
    </article>)}</div>
    <p className="lp2-pricing__note">{copy.unit}</p>
    {active && campaign && <p className="lp2-campaign-terms">{copy.terms.replace("{months}", String(campaign.discountMonths))}{commercialRules && <span className="block">{commercialRules}</span>}</p>}
    <details className="lp2-comparison"><summary>{copy.compare}</summary><div>{plans.map(plan => <article key={plan.id}><h3>{plan.name}</h3><ul>{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul></article>)}</div></details>
    <aside className="lp2-enterprise"><div><h3>{copy.enterprise}</h3><p>{copy.enterpriseCopy}</p><span className="sr-only">{subscriptionPlans.find(plan => plan.id === "enterprise")?.name}</span></div><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="lp2-text-link">{copy.contact}<ArrowRight aria-hidden="true" className="size-4" /></a></aside>
    <p className="lp2-pricing__note">{copy.note}</p>
  </div></section>;
}
