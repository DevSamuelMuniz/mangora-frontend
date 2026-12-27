import Link from "next/link";
import { ArrowRight, Check, Play } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { LandingConfig } from "@/lib/marketing";

/**
 * Vídeo de apresentação (onboarding v4) em destaque no início da landing.
 *
 * Performance: o arquivo é servido pelo próprio frontend em
 * /videos/mangora-onboarding-v4.mp4 (asset estático gerado no build a partir
 * de assets/marketing/, ver scripts/decode-onboarding-video.mjs), com
 * preload="none" e poster leve — nada do vídeo baixa antes do clique.
 * Sem autoplay: o som só toca quando a pessoa aperta o play.
 */
const copy = {
  "pt-BR": {
    tag: "VEJA O MANGORA EM 1MIN48",
    title: "Seu negócio inteiro em uma tela só.",
    text: "Assista à apresentação completa: vendas, pedidos, estoque e financeiro no mesmo sistema, adaptado ao seu tipo de negócio — restaurante, salão, loja, assistência técnica ou mercado.",
    label: "Vídeo de apresentação do Mangora, 1 minuto e 48 segundos, com narração e legendas em português",
    duration: "1min48 · narração e legendas",
    trial: "Teste qualquer plano por 7 dias grátis, sem cartão.",
    plans: "Depois do teste: Start R$ 60/mês · Business R$ 129/mês por loja · Premium R$ 249/mês por loja.",
    campaignPlans: "Na campanha de {percent}% por {months} meses: Start {start}/mês · Business {business}/mês por loja · Premium {premium}/mês por loja. Depois, preço regular.",
    start: "Começar grátis",
    seePlans: "Ver planos",
  },
  "en-US": {
    tag: "SEE MANGORA IN 1MIN48",
    title: "Your whole business on a single screen.",
    text: "Watch the full presentation (in Portuguese, with captions): sales, orders, stock and finances in one system, adapted to your type of business — restaurant, salon, shop, repair service or market.",
    label: "Mangora presentation video, 1 minute and 48 seconds, with Portuguese narration and captions",
    duration: "1min48 · narration and captions",
    trial: "Try any plan free for 7 days, no card required.",
    plans: "After the trial: Start R$ 60/month · Business R$ 129/month per store · Premium R$ 249/month per store.",
    campaignPlans: "With {percent}% off for {months} months: Start {start}/month · Business {business}/month per store · Premium {premium}/month per store. Regular price afterwards.",
    start: "Start free",
    seePlans: "View plans",
  },
  "es-ES": {
    tag: "MIRA MANGORA EN 1MIN48",
    title: "Todo tu negocio en una sola pantalla.",
    text: "Mira la presentación completa (en portugués, con subtítulos): ventas, pedidos, inventario y finanzas en un mismo sistema, adaptado a tu tipo de negocio — restaurante, salón, tienda, taller o mercado.",
    label: "Video de presentación de Mangora, 1 minuto y 48 segundos, con narración y subtítulos en portugués",
    duration: "1min48 · narración y subtítulos",
    trial: "Prueba cualquier plan gratis durante 7 días, sin tarjeta.",
    plans: "Después de la prueba: Start R$ 60/mes · Business R$ 129/mes por tienda · Premium R$ 249/mes por tienda.",
    campaignPlans: "Con {percent}% de descuento por {months} meses: Start {start}/mes · Business {business}/mes por tienda · Premium {premium}/mes por tienda. Después, precio regular.",
    start: "Empezar gratis",
    seePlans: "Ver planes",
  },
} as const;

export default function OnboardingVideo({ locale, campaign }: { locale: Locale; campaign?: LandingConfig | null }) {
  const text = locale === "en-US" ? copy["en-US"] : locale === "es-ES" ? copy["es-ES"] : copy["pt-BR"];
  // Linha de preços acompanha a campanha ativa; sem campanha, preço regular.
  const money = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(cents / 100);
  const discounted = (cents: number) => money(Math.round(cents * (100 - (campaign?.discountPercent ?? 0)) / 100));
  const plansLine = campaign?.promotionActive
    ? text.campaignPlans
      .replace("{percent}", String(campaign.discountPercent))
      .replace("{months}", String(campaign.discountMonths))
      .replace("{start}", discounted(6000))
      .replace("{business}", discounted(12900))
      .replace("{premium}", discounted(24900))
    : text.plans;
  return (
    <section id="video" className="lp2-video" aria-labelledby="lp2-video-title">
      <div className="lp2-container">
        <div className="lp2-video__panel">
          <div className="lp2-video__heading">
            <div>
              <p className="lp2-eyebrow lp2-video__tag">
                <Play aria-hidden="true" className="size-4" />
                {text.tag}
              </p>
              <h2 id="lp2-video-title">{text.title}</h2>
            </div>
            <div className="lp2-video__intro">
              <p>{text.text}</p>
              <div className="lp2-actions">
                <Link href="/cadastro" className="lp2-button">
                  {text.start}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <a href="#planos" className="lp2-text-link lp2-video__plans-link">
                  {text.seePlans}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </div>
            </div>
          </div>
          <figure className="lp2-video__figure">
            <div className="lp2-video__frame">
              <div className="lp2-video__chrome" aria-hidden="true">
                <span />
                <span />
                <span />
                <b>mangora.com.br</b>
                <em>{text.duration}</em>
              </div>
              <video
                className="lp2-video__player"
                controls
                playsInline
                preload="none"
                poster="/videos/mangora-onboarding-v4-poster.jpg"
                width={1920}
                height={1080}
                aria-label={text.label}
              >
                <source src="/videos/mangora-onboarding-v4.mp4" type="video/mp4" />
              </video>
            </div>
            <figcaption className="lp2-video__caption">
              <span className="lp2-video__trial">
                <Check aria-hidden="true" className="size-4" />
                {text.trial}
              </span>
              <span>{plansLine}</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
