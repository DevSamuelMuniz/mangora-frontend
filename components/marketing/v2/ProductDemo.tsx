"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, LayoutDashboard, ShoppingBag, ReceiptText, Boxes, CircleDollarSign, Users } from "lucide-react";
import { track } from "@/lib/analytics";
import { useI18n, useFormatters } from "@/i18n/provider";
import LandingSaleDemo from "./LandingSaleDemo";
import type { LandingCopy } from "@/lib/marketing/landing-content";

const icons = [LayoutDashboard, ShoppingBag, ReceiptText, Boxes, CircleDollarSign, Users];

export default function ProductDemo({ copy }: { copy: LandingCopy["demo"] }) {
  const [selected, setSelected] = useState(0);
  const panelId = useId();
  const { locale } = useI18n();
  const { formatCurrency } = useFormatters();
  const e = copy.examples, s = copy.status;
  const rows = selected === 1 ? [[e[0], s[0], formatCurrency(189.9)], [e[1], s[0], formatCurrency(75)], [e[2], s[1], formatCurrency(42)]]
    : selected === 3 ? [[e[3], s[3], `3 ${copy.units}`], [e[4], s[2], `18 ${copy.units}`], [e[5], s[2], `12 ${copy.units}`]]
    : selected === 4 ? [[e[6], s[4], formatCurrency(189.9)], [e[7], s[1], formatCurrency(320)], [e[8], s[5], formatCurrency(75)]]
    : [[e[9], s[6], `4 ${copy.purchases}`], [e[10], s[6], `2 ${copy.purchases}`], [e[11], s[6], `1 ${copy.purchases}`]];
  return <section id="por-dentro" className="lp2-section lp2-demo">
    <div className="lp2-container">
      <div className="lp2-section-heading"><p className="lp2-eyebrow">{copy.tag}</p><h2>{copy.title}</h2><p>{copy.description}</p></div>
      <LandingSaleDemo />
      <div className="lp2-demo__tabs" role="group" aria-label={copy.label}>{copy.modules.map((label, index) => {
        const Icon = icons[index];
        return <button type="button" key={label} aria-pressed={selected === index} aria-controls={panelId} onClick={() => { if (selected !== index) { setSelected(index); track("product_demo_viewed", { module: ["overview", "sales", "pdv", "stock", "finance", "customers"][index] }); } }}><Icon aria-hidden="true" className="size-4" />{label}</button>;
      })}</div>
      <div id={panelId} className="lp2-demo__panel" aria-label={copy.titles[selected]}>
        <div className="lp2-demo__narrative"><span className="lp2-demo__index">MANGORA / {copy.modules[selected]}</span><h3>{copy.titles[selected]}</h3><p aria-live="polite">{copy.benefits[selected]}</p><Link href="/cadastro" className="lp2-text-link">{copy.ownData}<ArrowRight aria-hidden="true" className="size-4" /></Link><small>{copy.disclaimer}</small></div>
        <div className="lp2-demo__screen">
          {selected === 0 ? <Image src="/marketing/dashboard.jpg" alt={copy.titles[0]} width={1360} height={820} sizes="(max-width: 767px) 100vw, 800px" />
            : selected === 2 ? <div className="lp2-demo-cart"><div><ReceiptText aria-hidden="true" className="size-6" /><span>{copy.sample} / PDV</span></div>{[e[3], e[4], e[5]].map((name, index) => <p key={name}><span>{name}<small>1 × {formatCurrency([59.9, 99.9, 30][index])}</small></span><strong>{formatCurrency([59.9, 99.9, 30][index])}</strong></p>)}<footer><span>{copy.total}</span><strong>{formatCurrency(189.8)}</strong></footer></div>
            : <div className="lp2-demo-table"><div className="lp2-demo-table__title">{copy.titles[selected]}<span>{copy.sample} · {locale}</span></div><table><caption className="sr-only">{copy.titles[selected]} — {copy.disclaimer}</caption><thead><tr>{copy.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={row[0]}>{row.map((cell, index) => <td key={index}>{cell}</td>)}</tr>)}</tbody></table></div>}
        </div>
      </div>
    </div>
  </section>;
}
