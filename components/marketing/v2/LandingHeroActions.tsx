import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";

import type { Locale } from "@/i18n/config";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";

export default function LandingHeroActions({ locale, start }: { locale: Locale; start: string }) {
  const copy = landingExperienceCopy(locale);
  return (
    <div className="lp2-actions lp2-entry-actions">
      <Link href="/cadastro" prefetch={false} className="lp2-button">
        {start}<ArrowRight aria-hidden="true" className="size-4" />
      </Link>
      <a href="#por-dentro" data-landing-action="demo_cta_clicked" className="lp2-text-link">
        <Play aria-hidden="true" className="size-4" />{copy.demo}
      </a>
    </div>
  );
}
