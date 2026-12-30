"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Globe2, Menu } from "lucide-react";
import BrandLogo from "@/components/brand/BrandLogo";
import { useI18n } from "@/i18n/provider";
import type { Locale } from "@/i18n/config";
import { localePath } from "@/i18n/urls";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";
import { marketCountries } from "@/lib/international";
import { usePreferredCountry } from "@/lib/regional/use-preferred-country";
import type { LandingCopy } from "@/lib/marketing/landing-content";

/** Um seletor só no cabeçalho: país · moeda, trocando o idioma junto. */
const localeByCountry: Record<string, Locale> = {
  BR: "pt-BR", PT: "pt-PT", US: "en-US", GB: "en-US", CA: "en-US", AU: "en-US", MX: "es-ES",
};

export default function LandingHeader({ copy }: { copy: LandingCopy["nav"] }) {
  const { setLocale, locale } = useI18n();
  const [country, setCountry] = usePreferredCountry();
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 16);
    const frame = requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", update); };
  }, []);
  const links = [[copy.features, "#recursos"], [copy.segments, "#segmentos"], [copy.steps, "#como-funciona"], [copy.plans, "#planos"]];
  const regionLabel = landingExperienceCopy(locale).region;
  const region = (
    <label className="lp2-region">
      <Globe2 aria-hidden="true" className="size-4" />
      <span className="sr-only">{regionLabel}</span>
      <select
        aria-label={regionLabel}
        value={marketCountries.some(item => item.country === country) ? country : "BR"}
        onChange={event => {
          setCountry(event.target.value);
          setLocale(localeByCountry[event.target.value] ?? "pt-BR", { fullNavigation: true });
        }}
      >
        {marketCountries.map(item => (
          <option key={item.country} value={item.country}>{item.country} · {item.currency}</option>
        ))}
      </select>
    </label>
  );
  return <header className={`lp2-header ${scrolled ? "lp2-header--scrolled" : ""}`}>
    <div className="lp2-container lp2-header__inner">
      <Link href={localePath("/", locale)} aria-label="Mangora"><BrandLogo className="h-8 sm:h-9" sizes="160px" priority /></Link>
      <nav className="lp2-desktop-nav" aria-label={copy.menu}>{links.map(([label, href]) => <a key={href} href={href}>{label}</a>)}</nav>
      <div className="lp2-header__actions"><div className="lp2-desktop-region">{region}</div><Link className="lp2-login" href="/login">{copy.login}</Link><Link href="/cadastro" prefetch={false} className="lp2-button lp2-header__cta">{copy.start}<ArrowRight aria-hidden="true" className="size-4" /></Link></div>
      <details ref={menu} className="lp2-mobile-menu" onKeyDown={event => { if (event.key === "Escape") { menu.current?.removeAttribute("open"); menu.current?.querySelector("summary")?.focus(); } }}>
        <summary aria-label={copy.menu}><Menu aria-hidden="true" className="size-6" /></summary>
        <nav aria-label={copy.menu} onClick={event => { if ((event.target as HTMLElement).closest("a")) menu.current?.removeAttribute("open"); }}>
          {links.map(([label, href]) => <a key={href} href={href}>{label}<ArrowRight aria-hidden="true" className="size-4" /></a>)}
          <Link href="/login">{copy.login}</Link><div className="lp2-mobile-region">{region}</div>
        </nav>
      </details>
    </div>
  </header>;
}
