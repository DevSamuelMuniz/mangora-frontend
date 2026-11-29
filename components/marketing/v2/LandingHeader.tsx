"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Menu } from "lucide-react";
import BrandLogo from "@/components/brand/BrandLogo";
import MarketSelector from "@/components/marketing/MarketSelector";
import { useI18n } from "@/i18n/provider";
import { locales, localeLabels, type Locale } from "@/i18n/config";
import type { LandingCopy } from "@/lib/marketing/landing-content";

export default function LandingHeader({ copy }: { copy: LandingCopy["nav"] }) {
  const { locale, setLocale } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 16);
    const frame = requestAnimationFrame(update);
    window.addEventListener("scroll", update, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", update); };
  }, []);
  const links = [[copy.features, "#recursos"], [copy.segments, "#segmentos"], [copy.steps, "#como-funciona"], [copy.plans, "#planos"]];
  const language = <label className="lp2-language"><span className="sr-only">{copy.language}</span><select aria-label={copy.language} value={locale} onChange={event => setLocale(event.target.value as Locale, { fullNavigation: true })}>{locales.map(item => <option key={item} value={item}>{localeLabels[item].label}</option>)}</select></label>;
  return <header className={`lp2-header ${scrolled ? "lp2-header--scrolled" : ""}`}>
    <div className="lp2-container lp2-header__inner">
      <Link href="/" aria-label="Mangora"><BrandLogo className="h-8 sm:h-9" sizes="160px" priority /></Link>
      <nav className="lp2-desktop-nav" aria-label={copy.menu}>{links.map(([label, href]) => <a key={href} href={href}>{label}</a>)}</nav>
      <div className="lp2-header__actions"><div className="lp2-desktop-region"><MarketSelector compact />{language}</div><Link className="lp2-login" href="/login">{copy.login}</Link><Link href="/cadastro" className="lp2-button lp2-header__cta">{copy.start}<ArrowRight aria-hidden="true" className="size-4" /></Link></div>
      <details ref={menu} className="lp2-mobile-menu" onKeyDown={event => { if (event.key === "Escape") { menu.current?.removeAttribute("open"); menu.current?.querySelector("summary")?.focus(); } }}>
        <summary aria-label={copy.menu}><Menu aria-hidden="true" className="size-6" /></summary>
        <nav aria-label={copy.menu} onClick={event => { if ((event.target as HTMLElement).closest("a")) menu.current?.removeAttribute("open"); }}>
          {links.map(([label, href]) => <a key={href} href={href}>{label}<ArrowRight aria-hidden="true" className="size-4" /></a>)}
          <Link href="/login">{copy.login}</Link><div className="lp2-mobile-region"><MarketSelector compact />{language}</div>
        </nav>
      </details>
    </div>
  </header>;
}
