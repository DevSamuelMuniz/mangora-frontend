import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import RegionalPlanPrice from "@/components/marketing/RegionalPlanPrice";
import { formatCatalogPrice, marketingPlans } from "@/lib/plans";
import { WHATSAPP_URL, type LandingCopy } from "@/lib/marketing/landing-content";
import type { LandingConfig } from "@/lib/marketing";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";
import { planPresentation } from "@/lib/marketing/plan-presentation";
import type { Locale } from "@/i18n/config";

export default function LandingPricing({ copy, campaign, locale }: { copy: LandingCopy["pricing"]; campaign: LandingConfig | null; locale: Locale }) {
  const text = landingExperienceCopy(locale);
  const active = campaign?.promotionActive === true;
  const eligible = campaign?.eligiblePlans ?? ["START", "BUSINESS", "PREMIUM"];
  const plans = marketingPlans.map(plan => {
    const presentation = planPresentation(plan, locale);
    const [trial, team, storePrice, ...capabilities] = presentation.features;
    const stores = storePrice.split(", ")[0];
    const keyCapability = capabilities[plan.id === "start" ? 2 : 3];
    return { ...presentation, highlights: [team, stores, keyCapability], features: [trial, team, stores, ...capabilities] };
  });
  const commercialRules = locale.startsWith("pt") && campaign?.commercialRules?.split(/(?<=\.)\s+/).filter(sentence => !/\bfree\b/i.test(sentence)).join(" ");
  return (
    <section id="planos" className="lp2-section lp2-pricing">
      <div className="lp2-container">
        <div className="lp2-section-heading"><h2>{copy.title}</h2><p>{copy.copy}</p></div>
        <p className="lp2-pricing__common"><Check aria-hidden="true" className="size-4 shrink-0" />{text.common}</p>
        <div className="lp2-plans">
          {plans.map(plan => {
            const amount = Number(plan.price) * 100;
            return (
              <article key={plan.id} className={`lp2-plan ${plan.featured ? "lp2-plan--featured" : ""} ${plan.id === "start" ? "lp2-plan--start" : ""}`}>
                {plan.featured && <span className="lp2-plan__badge">{copy.recommended}</span>}
                <h3>{plan.name}</h3>
                <p className="lp2-plan__description">{plan.description}</p>
                <div className="lp2-plan__price">
                  <RegionalPlanPrice planCode={plan.id.toUpperCase()} fallback={formatCatalogPrice(amount)} fallbackAmountCents={amount}
                    promotion={active && eligible.includes(plan.id.toUpperCase()) && campaign ? { percent: campaign.discountPercent, months: campaign.discountMonths } : null}
                    monthSuffix={copy.month} />
                </div>
                <ul className="lp2-plan__highlights">{plan.highlights.map(feature => <li key={feature}><Check aria-hidden="true" className="size-4" />{feature}</li>)}</ul>
                <Link href={`/cadastro?plan=${plan.id}`} prefetch={false} data-plan={plan.id} className={`lp2-button ${plan.featured || plan.id === "start" ? "" : "lp2-button--outline"}`}>
                  {text.planAction.replace("{plan}", plan.name)}<ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <p className="lp2-plan__trial">{copy.trial}</p>
              </article>
            );
          })}
        </div>
        <details className="lp2-plan-comparison">
          <summary>{text.compare}</summary>
          <div>{plans.map(plan => (
            <section key={plan.id}><h3>{plan.name}</h3><ul>{plan.features.map(feature => <li key={feature}>{feature}</li>)}</ul></section>
          ))}</div>
        </details>
        <p className="lp2-pricing__note">{copy.unit}</p>
        {active && campaign && <p className="lp2-campaign-terms">{copy.terms.replace("{months}", String(campaign.discountMonths))}{commercialRules && <span className="block">{commercialRules}</span>}</p>}
        <aside className="lp2-enterprise"><div><h3>{copy.enterprise}</h3><p>{copy.enterpriseCopy}</p></div><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="lp2-text-link">{copy.contact}<ArrowRight aria-hidden="true" className="size-4" /></a></aside>
        <p className="lp2-pricing__note">{copy.note}</p>
      </div>
    </section>
  );
}
