"use client";

import { useFormatters } from "@/i18n/provider";

import { useT } from "@/i18n/provider";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCircle2, Clock3, Eye, LoaderCircle, PackageCheck, Plus, Search, ShoppingCart, X, XCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import type { Purchase, PurchaseStatus } from "@/types/purchase";

import { usePurchaseAction, usePurchases } from "@/features/purchases/hooks/usePurchases";
import { FilterBar, FilterChips, PageHeader, StatStrip, filterInputClassName, primaryActionClassName } from "@/components/shared/PageLayout";

 const labels: Record<PurchaseStatus, string> = { PENDING: "Pendente", RECEIVED: "Recebida", CANCELLED: "Cancelada" };
export default function PurchaseCatalog() {
  const { formatDate, formatCurrency } = useFormatters();
  const t = useT();
  const query = useSearchParams(); const selectedId = query.get("selecionada"); const { data: purchases = [], isLoading: loading, error } = usePurchases(); const purchaseAction = usePurchaseAction(); const [actionError, setActionError] = useState(""); const [search, setSearch] = useState(""); const [status, setStatus] = useState("all"); const [selected, setSelected] = useState<Purchase | null>(null); const [reason, setReason] = useState("");
  const errorMessage = actionError || (error instanceof Error ? error.message : "");
  const [selectionApplied, setSelectionApplied] = useState(false);
  if (!selectionApplied && purchases.length > 0) {
    const found = selectedId ? purchases.find((item) => item.id === selectedId) ?? null : null;
    if (found) setSelected(found);
    setSelectionApplied(true);
  }
  const visible = useMemo(() => { const value = search.trim().toLocaleLowerCase("pt-BR"); return purchases.filter((item) => (!value || `${item.code} ${item.supplierName}`.toLocaleLowerCase("pt-BR").includes(value)) && (status === "all" || item.status === status)); }, [purchases, search, status]);
  async function action(type: "receive" | "cancel") { if (!selected) return; try { setActionError(""); const updated = await purchaseAction.mutateAsync({ id: selected.id, type, reason: type === "cancel" ? reason : undefined }); setSelected(updated); setReason(""); } catch (cause) { setActionError(cause instanceof Error ? cause.message : t("purchases.form.errors.action")); } }
  return (
    <>
      <section>
        <PageHeader eyebrow={t("purchases.eyebrow")} title={t("purchases.title")} subtitle={t("purchases.subtitle")}>
          <Link href="/compras?acao=novo" className={primaryActionClassName}>
            <Plus className="size-4" />
            {t("purchases.create")}
          </Link>
        </PageHeader>
        <StatStrip
          items={[
            { icon: Clock3, label: t("purchases.metrics.pending"), value: String(purchases.filter((item) => item.status === "PENDING").length), iconClassName: "bg-amber-50 text-amber-600", onClick: () => setStatus(status === "PENDING" ? "all" : "PENDING"), active: status === "PENDING" },
            { icon: PackageCheck, label: t("purchases.metrics.received"), value: String(purchases.filter((item) => item.status === "RECEIVED").length), iconClassName: "bg-green-50 text-green-600", onClick: () => setStatus(status === "RECEIVED" ? "all" : "RECEIVED"), active: status === "RECEIVED" },
            { icon: XCircle, label: t("purchases.metrics.cancelled"), value: String(purchases.filter((item) => item.status === "CANCELLED").length), iconClassName: "bg-red-50 text-red-600", onClick: () => setStatus(status === "CANCELLED" ? "all" : "CANCELLED"), active: status === "CANCELLED" },
          ]}
        />
        {purchases.some((item) => item.status === "PENDING") && status !== "PENDING" && (
          <button type="button" onClick={() => setStatus("PENDING")} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left transition hover:bg-amber-100/70">
            <Clock3 className="size-4 shrink-0 text-amber-600" />
            <span className="flex-1 text-xs font-semibold text-amber-900">
              {purchases.filter((item) => item.status === "PENDING").length} compra(s) aguardando recebimento — ao receber, o estoque entra automaticamente.
            </span>
            <span className="shrink-0 text-xs font-black text-amber-800">Ver agora</span>
          </button>
        )}
{errorMessage && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{errorMessage}</div>}<div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <FilterBar>
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <span className="sr-only">{t("purchases.searchLabel")}</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("purchases.searchPlaceholder")} className={filterInputClassName} />
            </label>
            <FilterChips
              label={t("purchases.table.status")}
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: t("purchases.allStatus"), count: purchases.length },
                { value: "PENDING", label: t("purchases.metrics.pending") },
                { value: "RECEIVED", label: t("purchases.metrics.received") },
                { value: "CANCELLED", label: t("purchases.metrics.cancelled") },
              ]}
            />
            <span className="ml-auto text-[11px] font-semibold text-slate-400">{visible.length} compra(s)</span>
          </FilterBar>
          {loading ? <div className="flex min-h-72 items-center justify-center text-xs"><LoaderCircle className="mr-2 size-5 animate-spin text-orange-600" />{t("purchases.loading")}</div> : visible.length ? <div className="overflow-x-auto"><table className="mangora-card-table w-full min-w-[760px] text-left"><thead className="border-b bg-slate-50 text-[10px] uppercase text-slate-400"><tr><th className="px-5 py-3">{t("purchases.table.purchase")}</th><th className="px-4 py-3">{t("purchases.table.supplier")}</th><th className="px-4 py-3">{t("purchases.table.issueDate")}</th><th className="px-4 py-3">{t("purchases.table.dueDate")}</th><th className="px-4 py-3">{t("purchases.table.total")}</th><th className="px-4 py-3">{t("purchases.table.status")}</th><th className="px-5 py-3">{t("purchases.table.actions")}</th></tr></thead><tbody className="divide-y divide-slate-100">{visible.map((purchase) => <tr key={purchase.id} className="hover:bg-slate-50"><td className="px-5 py-3.5"><p className="text-xs font-black text-orange-700">{purchase.code}</p><p className="mt-1 text-[9px] text-slate-400">{t("purchases.itemsCount", { count: purchase.items.length })}</p></td><td className="px-4 py-3.5 text-xs font-bold text-slate-700">{purchase.supplierName}</td><td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(new Date(purchase.issueDate))}</td><td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(new Date(purchase.dueDate))}</td><td className="px-4 py-3.5 text-xs font-black">{formatCurrency(purchase.total)}</td><td className="px-4 py-3.5"><Status status={purchase.status} /></td><td className="px-5 py-3.5"><button type="button" onClick={() => setSelected(purchase)} className="flex h-9 items-center gap-2 rounded-xl border px-3 text-[10px] font-bold text-slate-600"><Eye className="size-3.5" />{t("purchases.details")}</button></td></tr>)}</tbody></table></div> : <div className="flex min-h-72 flex-col items-center justify-center"><ShoppingCart className="size-7 text-slate-300" /><p className="mt-3 text-sm font-bold">{t("purchases.notFound")}</p></div>}</div></section>{selected && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"><div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"><div className="flex justify-between"><div><p className="text-[10px] font-bold uppercase text-orange-600">{t("purchases.detailsTitle")}</p><h2 className="mt-1 text-lg font-black">{selected.code} · {selected.supplierName}</h2><p className="mt-1 text-xs text-slate-500">{t("purchases.createdBy", { name: selected.createdByName })}</p></div><button type="button" onClick={() => setSelected(null)} aria-label={t("purchases.close")}><X className="size-4" /></button></div><div className="mt-4 grid gap-3 sm:grid-cols-3"><Info label={t("purchases.table.status")} value={labels[selected.status]} /><Info label={t("purchases.table.dueDate")} value={formatDate(new Date(selected.dueDate))} /><Info label={t("purchases.table.total")} value={formatCurrency(selected.total)} /></div><div className="mt-4 divide-y rounded-xl border">{selected.items.map((item) => <div key={item.id} className="flex justify-between gap-3 p-3"><div><p className="text-xs font-bold">{item.productName}</p><p className="text-[9px] text-slate-400">{item.quantity} × {t("purchases.form.fields.cost")}: {formatCurrency(item.unitCost)}</p><p className="mt-1 text-[9px] font-semibold text-emerald-700">{t("purchases.form.fields.salePrice")}: {item.salePrice == null ? "—" : formatCurrency(item.salePrice)}</p><p className="mt-1 text-[9px] font-semibold text-emerald-700">{t("purchases.form.fields.salePrice")}: {item.salePrice == null ? "—" : formatCurrency(item.salePrice)}</p></div><strong className="text-xs">{formatCurrency(item.subtotal)}</strong></div>)}</div>{selected.notes && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">{selected.notes}</p>}{selected.status === "PENDING" && <div className="mt-4 border-t pt-4"><button type="button" disabled={purchaseAction.isPending} onClick={() => void action("receive")} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 text-xs font-bold text-white disabled:opacity-50">{purchaseAction.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}{t("purchases.receive")}</button><div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]"><input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t("purchases.cancelReasonPlaceholder")} className="h-10 rounded-xl border px-3 text-xs" /><button type="button" disabled={purchaseAction.isPending || reason.trim().length < 3} onClick={() => void action("cancel")} className="h-10 rounded-xl bg-red-600 px-4 text-xs font-bold text-white disabled:opacity-50">{t("purchases.cancel")}</button></div></div>}{selected.status === "RECEIVED" && <div className="mt-4 rounded-xl bg-green-50 p-3 text-xs font-semibold text-green-700">{t("purchases.receivedNote")}</div>}{selected.cancelReason && <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">{t("purchases.cancelPrefix", { reason: selected.cancelReason })}</div>}</div></div>}
    </>
  );
}
function Status({ status }: { status: PurchaseStatus }) { const style = status === "RECEIVED" ? "bg-green-50 text-green-700" : status === "CANCELLED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"; const Icon = status === "RECEIVED" ? CheckCircle2 : status === "CANCELLED" ? XCircle : Clock3; return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold ${style}`}><Icon className="size-3" />{labels[status]}</span>; }
function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-slate-50 p-3"><p className="text-[9px] text-slate-400">{label}</p><p className="mt-1 text-xs font-bold">{value}</p></div>; }

