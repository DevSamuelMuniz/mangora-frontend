"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Gauge } from "lucide-react";
import type { AuthSession } from "@/lib/auth/types";
import { useT } from "@/i18n/provider";
import ModalDialog from "@/components/ui/ModalDialog";

/**
 * Reage ao 403 `PLAN_LIMIT_EXCEEDED` do backend (disparado por
 * `lib/api/client.ts`): a sessão está acima do limite do plano atual — ex.:
 * 2º funcionário ou 2ª loja depois que o trial venceu e a conta caiu para o
 * Free. Explica sem apagar nada e oferece o upgrade; quem não é proprietário
 * é orientado a pedir ao dono. Rotas de assinatura não exibem o modal para
 * não atrapalhar o próprio upgrade.
 */
export default function PlanLimitExceededModal({ session }: { session: AuthSession }) {
  const t = useT();
  const pathname = usePathname();
  const isOwner = session.membership.role === "OWNER";
  const billingRoute = pathname === "/assinatura" || pathname.startsWith("/assinatura/");
  const [detail, setDetail] = useState<string | null>(null);

  useEffect(() => {
    function onPlanLimitExceeded(event: Event) {
      const message = (event as CustomEvent<unknown>).detail;
      setDetail(typeof message === "string" && message ? message : "");
    }
    window.addEventListener("mangora:plan-limit-exceeded", onPlanLimitExceeded);
    return () => window.removeEventListener("mangora:plan-limit-exceeded", onPlanLimitExceeded);
  }, []);

  if (detail === null || billingRoute) return null;
  return (
    <ModalDialog title={t("billing.planLimit.title")} onClose={() => setDetail(null)}>
      <p className="flex items-start gap-3 text-sm leading-6 text-slate-600">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff0dd] text-[#ce4a0a]"><Gauge className="size-5" /></span>
        <span>{detail || t("billing.planLimit.description")}</span>
      </p>
      {detail && <p className="text-sm leading-6 text-slate-600">{t("billing.planLimit.description")}</p>}
      <div className="flex flex-wrap gap-3">
        {isOwner ? (
          <Link href="/assinatura" onClick={() => setDetail(null)} className="inline-flex items-center gap-2 rounded-xl bg-[#ff6b1a] px-5 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#c9460b] transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-orange-600">
            {t("billing.planLimit.upgrade")}<ArrowRight className="size-4" />
          </Link>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">{t("billing.planLimit.ownerRequired")}</p>
        )}
        <button type="button" onClick={() => setDetail(null)} className="cursor-pointer rounded-xl border-2 border-[#123d2b]/15 px-5 py-3 text-sm font-extrabold text-[#315847] hover:bg-[#fff8ea] focus-visible:outline-2 focus-visible:outline-orange-600">
          {t("billing.planLimit.close")}
        </button>
      </div>
    </ModalDialog>
  );
}
