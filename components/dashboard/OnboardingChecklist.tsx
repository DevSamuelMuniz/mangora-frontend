"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, PackagePlus, ShoppingCart, UserPlus, Users, X, type LucideIcon } from "lucide-react";
import { useT } from "@/i18n/provider";

type StepId = "product" | "sale" | "customer" | "employee";

type OnboardingState = { dismissed: boolean; done: Partial<Record<StepId, boolean>> };

const steps: Array<{ id: StepId; href: string; icon: LucideIcon }> = [
  { id: "product", href: "/produtos?acao=novo", icon: PackagePlus },
  { id: "sale", href: "/vendas?acao=novo", icon: ShoppingCart },
  { id: "customer", href: "/clientes?acao=novo", icon: UserPlus },
  { id: "employee", href: "/funcionarios?acao=novo", icon: Users },
];

export default function OnboardingChecklist({
  companyId,
  eligible,
  hasSale,
  hasCustomer,
}: {
  companyId: string;
  eligible: boolean;
  hasSale: boolean;
  hasCustomer: boolean;
}) {
  const t = useT();
  const storageKey = `mangora:onboarding:${companyId}`;
  const [state, setState] = useState<OnboardingState | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(storageKey);
        setState(saved ? (JSON.parse(saved) as OnboardingState) : eligible ? { dismissed: false, done: {} } : null);
      } catch {
        setState(eligible ? { dismissed: false, done: {} } : null);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [eligible, storageKey]);

  if (!state || state.dismissed) return null;

  const autoDone: Partial<Record<StepId, boolean>> = { sale: hasSale, customer: hasCustomer };
  const isDone = (id: StepId) => Boolean(autoDone[id] || state.done[id]);
  const doneCount = steps.filter((step) => isDone(step.id)).length;
  if (doneCount === steps.length) return null;

  function persist(next: OnboardingState) {
    setState(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Checklist continua funcionando na sessão mesmo sem persistência.
    }
  }

  return (
    <article className="mt-4 rounded-2xl border border-orange-200 bg-orange-50/60 p-4 shadow-sm sm:p-5" aria-label={t("dashboard.onboarding.title")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-950">{t("dashboard.onboarding.title")}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{t("dashboard.onboarding.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => persist({ ...state, dismissed: true })}
          aria-label={t("dashboard.onboarding.dismiss")}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white hover:text-slate-700"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={steps.length} aria-label={t("dashboard.onboarding.progress", { done: doneCount, total: steps.length })}>
          <div className="h-full rounded-full bg-orange-500 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
        </div>
        <span className="text-xs font-bold text-slate-600">{t("dashboard.onboarding.progress", { done: doneCount, total: steps.length })}</span>
      </div>

      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {steps.map((step) => {
          const done = isDone(step.id);
          const Icon = step.icon;
          return (
            <li key={step.id} className={`flex items-center gap-3 rounded-xl border bg-white p-3 ${done ? "border-green-200" : "border-slate-200"}`}>
              <button
                type="button"
                disabled={Boolean(autoDone[step.id])}
                onClick={() => persist({ ...state, done: { ...state.done, [step.id]: !state.done[step.id] } })}
                aria-pressed={done}
                aria-label={t(`dashboard.onboarding.steps.${step.id}`)}
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${done ? "border-green-600 bg-green-600 text-white" : "border-slate-300 text-transparent hover:border-orange-400"}`}
              >
                <Check className="size-3.5" />
              </button>
              <Icon className={`size-4 shrink-0 ${done ? "text-green-600" : "text-orange-600"}`} aria-hidden="true" />
              <span className={`min-w-0 flex-1 text-xs font-bold ${done ? "text-slate-400 line-through" : "text-slate-800"}`}>
                {t(`dashboard.onboarding.steps.${step.id}`)}
              </span>
              {!done && (
                <Link href={step.href} className="flex shrink-0 items-center gap-1 text-xs font-extrabold text-orange-600 transition hover:text-orange-700">
                  {t("dashboard.onboarding.go")}
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
