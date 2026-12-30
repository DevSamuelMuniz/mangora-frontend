import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShoppingBag, Boxes, ReceiptText, BarChart3, ShieldCheck, LockKeyhole, LifeBuoy, FileText, Store, Utensils, Check, Plus } from "lucide-react";
import MascotPose from "@/components/brand/MascotPose";
import { WHATSAPP_URL, type LandingCopy } from "@/lib/marketing/landing-content";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";
import type { LandingConfig } from "@/lib/marketing";
import { localePath } from "@/i18n/urls";
import type { Locale } from "@/i18n/config";

export function ProductImage({ caption, priority = false, src = "/marketing/dashboard.jpg" }: { caption: string; priority?: boolean; src?: string }) {
  return <figure className="lp2-product"><div className="lp2-product__chrome" aria-hidden="true"><span /><span /><span /><b>MANGORA / ONLINE</b></div><Image src={src} alt="" width={1360} height={src.includes("products") ? 900 : 820} priority={priority} fetchPriority={priority ? "high" : undefined} sizes="(max-width: 767px) 100vw, (max-width: 1279px) 65vw, 900px" /><figcaption>{caption}</figcaption></figure>;
}
export function ProblemSection({ copy }: { copy: LandingCopy["problem"] }) {
  return <section className="lp2-section lp2-problem"><div className="lp2-container lp2-problem__layout"><div><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2><p className="lp2-lead">{copy.copy}</p></div><div className="lp2-transformation"><div className="lp2-transformation__before"><h3>{copy.before}</h3><ul>{copy.scattered.map((item, index) => <li key={item}><span aria-hidden="true">{[".xlsx", "nota", "?"][index]}</span>{item}</li>)}</ul></div><ArrowRight aria-hidden="true" className="lp2-transformation__arrow" /><div className="lp2-transformation__after"><h3>{copy.after}</h3><ul>{copy.connected.map(item => <li key={item}><Check aria-hidden="true" className="size-4" />{item}</li>)}</ul></div></div></div></section>;
}
export function FlowSection({ copy }: { copy: LandingCopy["flow"] }) {
  const icons = [ShoppingBag, Boxes, ReceiptText, BarChart3];
  return <section className="lp2-section lp2-flow"><div className="lp2-container"><div className="lp2-section-heading"><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2><p>{copy.copy}</p></div><ol>{copy.items.map((item, index) => { const Icon = icons[index]; return <li key={item}><Icon aria-hidden="true" /><strong>{item}</strong>{index < 3 && <ArrowRight aria-hidden="true" className="lp2-flow__arrow" />}</li>; })}</ol><p className="lp2-footnote">{copy.note}</p></div></section>;
}
export function FeatureSections({ copy, caption, labels }: { copy: LandingCopy["features"]; caption: string; labels: string[] }) {
  return <section id="recursos" className="lp2-section lp2-features"><div className="lp2-container"><div className="lp2-section-heading"><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2></div><div className="lp2-feature-primary"><div><span className="lp2-feature-label">{labels[1]}</span><h3>{copy.pdv}</h3><p>{copy.pdvCopy}</p><a href="#por-dentro" className="lp2-text-link">{copy.explore}<ArrowRight aria-hidden="true" className="size-4" /></a></div><ProductImage caption={caption} src="/marketing/products.jpg" /></div><div className="lp2-feature-pair"><article><span className="lp2-feature-label"><Boxes aria-hidden="true" />{labels[3]}</span><h3>{copy.stock}</h3><p>{copy.stockCopy}</p><div className="lp2-stock-mark" aria-hidden="true"><span>ENTRADA <b>+</b></span><span>ESTOQUE <Boxes /></span><span>SAÍDA <b>−</b></span></div></article><article><span className="lp2-feature-label"><ReceiptText aria-hidden="true" />{labels[4]}</span><h3>{copy.finance}</h3><p>{copy.financeCopy}</p><div className="lp2-finance-mark" aria-hidden="true"><span>RECEITAS <Plus /></span><span>DESPESAS <span>−</span></span><strong>VISÃO DO NEGÓCIO <BarChart3 /></strong></div></article></div><div className="lp2-feature-relationships"><h3>{copy.clients}</h3><p>{copy.clientsCopy}</p><a href="#por-dentro" className="lp2-text-link">{copy.explore}<ArrowRight aria-hidden="true" className="size-4" /></a></div></div></section>;
}
export function SegmentsSection({ copy, locale }: { copy: LandingCopy["segments"]; locale: Locale }) {
  const text = landingExperienceCopy(locale);
  return <section id="segmentos" className="lp2-section lp2-segments"><div className="lp2-container">
    <div className="lp2-section-heading"><h2>{copy.title}</h2><p>{copy.copy}</p></div>
    <div className="lp2-segment-examples">
      <article><Store aria-hidden="true" /><h3>{copy.names[1]}</h3><p>{text.retail}</p>
        {locale === "pt-BR" && <Link className="lp2-text-link" href="/guias">{text.retailLink}<ArrowRight aria-hidden="true" className="size-4" /></Link>}
      </article>
      <article><Utensils aria-hidden="true" /><h3>{copy.names[2]}</h3><p>{text.restaurant}</p>
        <Link className="lp2-text-link" href="/pedido/pizzaria-demo-teste" prefetch={false}>{text.restaurantLink}<ArrowRight aria-hidden="true" className="size-4" /></Link>
      </article>
    </div>
    <ul className="lp2-segments__more">{[0, 3, 4, 5].map((i) => <li key={copy.names[i]}>{copy.names[i]}</li>)}</ul>
  </div></section>;
}
export function StepsSection({ copy }: { copy: LandingCopy["steps"] }) {
  return <section id="como-funciona" className="lp2-section lp2-steps"><div className="lp2-container"><div className="lp2-section-heading"><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2></div><ol>{copy.items.map((title, index) => <li key={title}><span>{String(index + 1).padStart(2, "0")}</span><h3>{title}</h3><p>{copy.descriptions[index]}</p></li>)}</ol></div></section>;
}
export function TrustSection({ copy, locale }: { copy: LandingCopy["trust"]; locale: Locale }) {
  const icons = [ShieldCheck, LockKeyhole, LifeBuoy, FileText]; const urls = ["/seguranca", "/privacidade", "/suporte", "/termos"];
  return <section className="lp2-section lp2-trust"><div className="lp2-container"><div className="lp2-section-heading"><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2></div><div>{copy.items.map((title, index) => { const Icon = icons[index]; return <article key={title}><Icon aria-hidden="true" /><h3><Link href={localePath(urls[index], locale)}>{title}</Link></h3><p>{copy.texts[index]}</p></article>; })}</div></div></section>;
}
export function FaqSection({ copy }: { copy: LandingCopy["faq"] }) {
  return <section id="duvidas" className="lp2-section lp2-faq"><div className="lp2-container lp2-faq__layout"><h2>{copy.title}</h2><div>{copy.items.map(([question, answer]) => <details key={question}><summary>{question}<Plus aria-hidden="true" className="size-5" /></summary><p>{answer}</p></details>)}</div></div></section>;
}
export function ClosingSection({ copy, start, campaign }: { copy: LandingCopy["closing"]; start: string; campaign: LandingConfig | null }) {
  return <section id="contato" className="lp2-section lp2-closing"><div className="lp2-container"><div><p className="lp2-eyebrow">MANGORA</p><h2>{copy.title}</h2><p>{copy.copy}</p>{campaign?.promotionActive && <p className="lp2-closing__offer">{campaign.campaignName || "Mangora"} · {campaign.discountPercent}% OFF</p>}<div className="lp2-actions"><Link href="/cadastro" className="lp2-button">{start}<ArrowRight aria-hidden="true" className="size-4" /></Link><a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="lp2-button lp2-button--light">{copy.contact}<ArrowRight aria-hidden="true" className="size-4" /></a></div></div><MascotPose pose="wave" className="lp2-closing__mascot" label="Mascote oficial Mangora" /></div></section>;
}
