"use client";

import { CheckCircle2, LoaderCircle, Save, TriangleAlert } from "lucide-react";

type Props = {
  formId: string;
  dirty: boolean;
  saving: boolean;
  disabled?: boolean;
  status: string;
  success?: string;
  error?: string;
  submitLabel: string;
  savingLabel: string;
};

/** Form-owning workspace places this last in normal flow so the whole form remains reachable. */
export default function SettingsSaveBar({ formId, dirty, saving, disabled = false, status, success, error, submitLabel, savingLabel }: Props) {
  const Icon = saving ? LoaderCircle : error || dirty ? TriangleAlert : CheckCircle2;
  return (
    <aside aria-label={submitLabel} data-settings-save-bar className="sticky bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-4 print:hidden">
      <div role="status" aria-live="polite" aria-atomic="true" className="flex min-w-0 items-start gap-2">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${error || dirty ? "bg-amber-50 text-amber-800" : "bg-green-50 text-green-700"}`}>
          <Icon aria-hidden="true" className={`size-5 ${saving ? "motion-safe:animate-spin" : ""}`} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-black text-slate-950">{saving ? savingLabel : status}</p>
          {error && <p className="mt-0.5 break-words text-xs text-red-700">{error}</p>}
          {!error && success && <p className="mt-0.5 break-words text-xs text-green-700">{success}</p>}
        </div>
      </div>
      <button type="submit" form={formId} disabled={disabled || !dirty || saving} aria-busy={saving} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500">
        {saving ? <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" /> : <Save aria-hidden="true" className="size-4" />}{saving ? savingLabel : submitLabel}
      </button>
    </aside>
  );
}
