"use client";

import { PackageOpen } from "lucide-react";
import { useFormatters, useT } from "@/i18n/provider";
import type { ScheduledOrderItem } from "@/types/scheduled-order";

export default function ScheduledOrderItemsSummary({ items }: { items: ScheduledOrderItem[] }) {
  const t = useT();
  const { formatCurrency, formatNumber } = useFormatters();
  const safeItems = Array.isArray(items) ? items : [];
  const quantity = safeItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  return (
    <section aria-label={t("scheduledOrders.orderedItems")} className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-950"><PackageOpen className="size-5 text-slate-600" aria-hidden />{t("scheduledOrders.orderedItems")}</h3>
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">{t("scheduledOrders.itemCount", { count: quantity })}</span>
      </div>
      {safeItems.length === 0 ? (
        <p className="px-4 py-4 text-sm text-slate-600">{t("scheduledOrders.noItemsProvided")}</p>
      ) : (
        <ul className="divide-y divide-slate-200 bg-white">
          {safeItems.map((item) => {
            const unit = Number(item.unitPrice);
            const count = Number(item.quantity);
            return (
              <li key={item.id} className="flex min-w-0 items-start gap-3 px-4 py-3.5">
                <span aria-label={t("scheduledOrders.quantity") + ": " + formatNumber(count)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50 px-2 text-lg font-black tabular-nums text-slate-950 ring-1 ring-slate-200">{formatNumber(count)}×</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <p className="min-w-0 flex-[1_1_9rem] break-words text-base font-extrabold leading-snug text-slate-950">{item.description}</p>
                    {Number.isFinite(unit) && Number.isFinite(count) && <strong className="shrink-0 text-sm font-extrabold tabular-nums text-slate-950">{formatCurrency(unit * count)}</strong>}
                  </div>
                  {item.variation && <p className="mt-1 break-words text-sm text-slate-600">{item.variation}</p>}
                  {item.notes && <p className="mt-2 break-words rounded-lg bg-amber-50 px-2.5 py-2 text-sm leading-5 text-amber-900"><strong>{t("scheduledOrders.itemNotes")}:</strong> {item.notes}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
