import type { Locale } from "@/i18n/config";
import type { LandingConfig } from "@/lib/marketing";
import type { LandingCopy } from "@/lib/marketing/landing-content";
import LandingPricing from "./LandingPricing";
import { FeatureSections, FaqSection, SegmentsSection, StepsSection, TrustSection } from "./LandingSections";
import OnboardingVideo from "./OnboardingVideo";
import ProductDemo from "./ProductDemo";

export default function LandingBody({ copy, campaign, locale }: {
  copy: LandingCopy;
  campaign: LandingConfig | null;
  locale: Locale;
}) {
  return (
    <>
      <ProductDemo copy={copy.demo} />
      <FeatureSections copy={copy.features} caption={copy.hero.caption} labels={copy.demo.modules} />
      <SegmentsSection copy={copy.segments} locale={locale} />
      <LandingPricing copy={copy.pricing} campaign={campaign} locale={locale} />
      <StepsSection copy={copy.steps} />
      <TrustSection copy={copy.trust} locale={locale} />
      <OnboardingVideo locale={locale} />
      <FaqSection copy={copy.faq} />
    </>
  );
}
