"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowRight, Boxes, CheckCircle2, ReceiptText } from "lucide-react";

import { useFormatters, useLocale } from "@/i18n/provider";
import { track } from "@/lib/analytics";
import { landingExperienceCopy } from "@/lib/marketing/landing-experience-copy";

const subscribeHydration = () => () => {};
const sample = { stock: 12, cash: 120, price: 28 };

export default function LandingSaleDemo() {
  const copy = landingExperienceCopy(useLocale());
  const { formatCurrency } = useFormatters();
  const [sold, setSold] = useState(false);
  const interactive = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const units = copy.units.replace("{count}", String(sample.stock - Number(sold)));

  function toggleSale() {
    if (!sold) track("demo_sale_simulated");
    setSold(!sold);
  }

  return (
    <article className="lp2-sale-demo" aria-labelledby="lp2-sale-demo-title">
      <div className="lp2-sale-demo__copy">
        <h3 id="lp2-sale-demo-title">{copy.demoTitle}</h3>
        <p>{copy.demoHint}</p>
        <button type="button" className={`lp2-button ${sold ? "lp2-button--outline" : ""}`} onClick={toggleSale} disabled={!interactive}>
          {sold ? copy.reset : copy.demoAction}
        </button>
      </div>
      <div className="lp2-sale-demo__data" aria-live="polite">
        <dl>
          <div><dt><ReceiptText aria-hidden="true" />{copy.product}</dt><dd>{formatCurrency(sample.price)}</dd></div>
          <div><dt><Boxes aria-hidden="true" />{copy.stock}</dt><dd>{units}</dd></div>
          <div><dt><ArrowRight aria-hidden="true" />{copy.cash}</dt><dd>{formatCurrency(sample.cash + (sold ? sample.price : 0))}</dd></div>
        </dl>
        <p>{sold && <CheckCircle2 aria-hidden="true" />}{sold ? copy.completed : copy.ready}</p>
      </div>
    </article>
  );
}
