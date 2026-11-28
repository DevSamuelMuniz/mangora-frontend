"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoaderCircle, SlidersHorizontal } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSaveCompanySettings, companySettingsQueryKey } from "@/features/settings/hooks/useSettings";
import { businessSegments } from "@/lib/business-profiles";
import { can } from "@/lib/permissions";
import { useT } from "@/i18n/provider";
import { useBusinessProfile } from "./BusinessProfileProvider";

/** Native select: popup geometry and keyboard behavior belong to the platform. */
export default function BusinessProfileSelector() {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, segment, showAll, toggleAll } = useBusinessProfile();
  const save = useSaveCompanySettings();
  const [status, setStatus] = useState<"saved" | "error" | null>(null);
  const editable = can(session.membership.role, "company:configure");

  async function changeSegment(value: string) {
    if (!editable || save.isPending || value === segment) return;
    setStatus(null);
    try {
      const company = await save.mutateAsync({ segment: value });
      queryClient.setQueryData(companySettingsQueryKey, company);
      setStatus("saved");
      router.refresh();
    } catch {
      setStatus("error");
    }
  }

  return <section className="mangora-business-profile mx-3 mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3" aria-label={t("navigation.business.title")}>
    <label htmlFor="business-segment" className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-800"><SlidersHorizontal className="size-3.5" aria-hidden="true" />{t("navigation.business.title")}</label>
    <select id="business-segment" value={segment} disabled={!editable || save.isPending} onChange={(event) => void changeSegment(event.target.value)} aria-describedby="business-segment-help business-segment-status" aria-busy={save.isPending} className="h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 disabled:opacity-70">
      {businessSegments.map((value) => <option key={value} value={value}>{t(`navigation.business.segments.${value}`)}</option>)}
    </select>
    <p id="business-segment-help" className="mt-2 text-[11px] leading-relaxed text-slate-500">{t(editable ? "navigation.business.help" : "navigation.business.readOnly")}</p>
    <button type="button" onClick={toggleAll} aria-pressed={showAll} className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 px-2 text-xs font-bold text-slate-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-orange-500">{t(showAll ? "navigation.business.showRecommended" : "navigation.business.showAll")}</button>
    <p id="business-segment-status" data-status={status} role="status" aria-live="polite" className={`mt-1 min-h-5 text-[10px] leading-4 ${status === "error" ? "text-red-700" : "text-slate-600"}`}>
      {save.isPending ? <><LoaderCircle aria-hidden="true" className="mr-1 inline size-3 animate-spin" />{t("navigation.business.saving")}</> : status ? t(`navigation.business.${status}`) : null}
    </p>
  </section>;
}
