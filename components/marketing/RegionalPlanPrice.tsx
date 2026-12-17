"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api/client";
import type { RegionalPrice } from "@/lib/international";
import { useT } from "@/i18n/provider";
import { formatCatalogPrice } from "@/lib/plans";

export default function RegionalPlanPrice({ planCode, fallback, fallbackAmountCents, promotion, monthSuffix }: { planCode: string; fallback: string; fallbackAmountCents?: number; promotion?: { percent: number; months: number } | null; monthSuffix?: string }) {
  const t = useT();
  const [price, setPrice] = useState<RegionalPrice | null>(null);
  useEffect(() => {
    let active = true;
    apiRequest<RegionalPrice>(`/pricing?plan=${encodeURIComponent(planCode)}`).then((result) => { if (active) setPrice(result); }).catch(() => undefined);
    return () => { active = false; };
  }, [planCode]);
  // O sufixo "/mês por loja" só aparece fora de campanha: em campanha, a
  // linha "Depois: {price}/mês por loja" já traz período e unidade, e o
  // sufixo ao lado duplicava o texto (".../mês /mês por loja").
  if (!promotion) return <>{price?.formatted ?? fallback}{monthSuffix && <span className="lp2-plan__month">{monthSuffix}</span>}</>;
  // Campanha ativa sem resposta da API: desconto calculado sobre o preço do catálogo.
  if (!price) {
    if (fallbackAmountCents == null) return <span className="block text-base leading-6">{t("landing.campaign.unavailable")}</span>;
    const discounted = formatCatalogPrice(Math.round(fallbackAmountCents * (100 - promotion.percent) / 100));
    return <span className="campaign-price"><del>{fallback}</del><span>{discounted}</span><small>{promotion.percent}% OFF · {t("landing.campaign.pricePeriod", { months: promotion.months })}</small><small>{t("landing.campaign.regular", { price: fallback })}</small></span>;
  }
  const activeOffer = price.promotion;
  if (!activeOffer) return <>{price.formatted}{monthSuffix && <span className="lp2-plan__month">{monthSuffix}</span>}</>;
  const discounted = new Intl.NumberFormat(price.locale, { style: "currency", currency: price.currency }).format(Math.round(price.amount * (100 - activeOffer.percent) / 100) / 100);
  return <span className="campaign-price"><del>{price.formatted}</del><span>{discounted}</span><small>{activeOffer.percent}% OFF · {t("landing.campaign.pricePeriod", { months: activeOffer.months })}</small><small>{t("landing.campaign.regular", { price: price.formatted })}</small></span>;
}
