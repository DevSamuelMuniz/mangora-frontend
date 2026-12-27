import Link from "next/link";
import BrandLogo from "@/components/brand/BrandLogo";
import { localePath } from "@/i18n/urls";
import type { Locale } from "@/i18n/config";
import MarketSelector from "@/components/marketing/MarketSelector";
import { WHATSAPP_URL, type LandingCopy } from "@/lib/marketing/landing-content";

export default function LandingFooter({ copy, nav, locale }: { copy: LandingCopy["footer"]; nav: LandingCopy["nav"]; locale: Locale }) {
  const groups: Array<{ title: string; links: string[][] }> = [
    { title: copy.platform, links: [[nav.features, "#recursos"], [nav.segments, "#segmentos"], [nav.steps, "#como-funciona"], [nav.plans, "#planos"], [nav.login, "/login"]] },
    { title: copy.company, links: [[copy.about, "/sobre"], [copy.guides, "/guias"], [copy.support, "/suporte"], [copy.partners, "/parceiros"], [copy.contact, "#contato"]] },
    { title: copy.trust, links: [[copy.terms, "/termos"], [copy.privacy, "/privacidade"], [copy.security, "/seguranca"], ["LGPD", "/lgpd"]] },
  ];
  return <footer className="lp2-footer"><div className="lp2-container"><div className="lp2-footer__grid"><div><BrandLogo className="h-10" sizes="160px" /><p>{copy.tagline}</p><a href="https://www.instagram.com/sistemamangora" target="_blank" rel="noopener noreferrer" className="lp2-social">Instagram / @sistemamangora</a><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="lp2-social">WhatsApp ↗</a></div>{groups.map(group => <nav key={group.title} aria-label={group.title}><h3>{group.title}</h3><ul>{group.links.map(([label, href]) => <li key={href}><Link href={href === "/guias" || href === "/login" || href.startsWith("#") ? href : localePath(href, locale)}>{label}</Link></li>)}</ul></nav>)}</div><div className="lp2-footer__bottom"><span>© {new Date().getUTCFullYear()} Mangora. {copy.rights}</span><MarketSelector compact /></div></div></footer>;
}
