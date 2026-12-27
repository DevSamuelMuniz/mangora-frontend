"use client";

import { Lock } from "lucide-react";

/**
 * Cadeado de recurso por plano (mesmo padrão visual do WhatsApp automático):
 * explica que é Business para cima e leva para /assinatura. No trial Start,
 * o texto oferece trocar o teste para Business sem prorrogar os dias.
 */
export default function PlanFeatureLock({
  title,
  hint,
  upgradeLabel,
}: {
  title: string;
  hint: string;
  upgradeLabel: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
        <Lock className="size-4" aria-hidden />
        {title}
      </p>
      <p className="mt-1 text-sm leading-5 text-slate-600">{hint}</p>
      <a
        href="/assinatura"
        className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-orange-600"
      >
        {upgradeLabel}
      </a>
    </div>
  );
}
