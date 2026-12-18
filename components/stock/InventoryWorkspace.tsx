"use client";

import { useFormatters } from "@/i18n/provider";

import { useMemo, useState } from "react";
import { useT } from "@/i18n/provider";
import { CheckCircle2, ClipboardCheck, History, LoaderCircle, PackageCheck, Plus, Search, X } from "lucide-react";
import { PageHeader, StatStrip, primaryActionClassName } from "@/components/shared/PageLayout";

import { useProducts } from "@/features/products/hooks/useProducts";
import { useAddCountItems, useCancelStockCount, useCompleteStockCount, useCreateStockCount, useStockCounts } from "@/features/stock/hooks/useInventoryBatches";

import { stockCountStatusLabels, type StockCount } from "@/types/stock";

const statusStyle: Record<StockCount["status"], string> = {
  DRAFT: "bg-amber-50 text-amber-700 border-amber-200",
  COMPLETED: "bg-green-50 text-green-700 border-green-200",
  CANCELLED: "bg-red-50 text-red-600 border-red-200",
};

export default function InventoryWorkspace() {
  const { formatDate } = useFormatters();
  const t = useT();
  const { data: counts = [], isLoading, error, refetch } = useStockCounts();
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<StockCount | null>(null);
  const draftCount = counts.filter((count) => count.status === "DRAFT").length;
  const completedCount = counts.filter((count) => count.status === "COMPLETED").length;

  return (
    <section>
      <PageHeader eyebrow={t("stock.inventory.eyebrow")} title={t("stock.inventory.title")} subtitle={t("stock.inventory.subtitle")}>
        <button type="button" onClick={() => setShowNew(true)} className={primaryActionClassName}>
          <Plus className="size-4" />
          {t("stock.inventory.new")}
        </button>
      </PageHeader>

      <StatStrip
        items={[
          {
            icon: ClipboardCheck,
            label: t("stock.inventory.draftsCount"),
            value: isLoading ? "—" : String(draftCount),
            hint: t("stock.inventory.draftHint"),
            iconClassName: "bg-amber-50 text-amber-600",
          },
          {
            icon: History,
            label: t("stock.inventory.completedCount"),
            value: isLoading ? "—" : String(completedCount),
            hint: t("stock.inventory.completedHint"),
            iconClassName: "bg-green-50 text-green-600",
          },
        ]}
      />

      {notice && <div role="status" className="mt-4 flex items-center justify-between rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-semibold text-green-700"><span>{notice}</span><button type="button" onClick={() => setNotice("")} className="font-bold underline">{t("stock.inventory.close")}</button></div>}
      {actionError && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">{actionError}</div>}


      {isLoading ? <div className="mt-3 flex min-h-40 items-center justify-center text-xs font-semibold text-slate-500"><LoaderCircle className="mr-2 size-5 animate-spin text-orange-600" />{t("stock.inventory.loading")}</div> : error ? <div className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700">{error instanceof Error ? error.message : t("stock.inventory.loadFailed")}<button type="button" onClick={() => void refetch()} className="ml-2 font-bold underline">{t("stock.inventory.retry")}</button></div> : !counts.length ? <Empty /> : (
        <div className="mt-3 space-y-2">
          {counts.map((count) => (
            <article key={count.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <button type="button" onClick={() => count.status === "DRAFT" ? setEditing(count) : setEditing(editing?.id === count.id ? null : count)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 sm:px-5">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><ClipboardCheck className="size-4" /></span>
                  <div><p className="text-xs font-black text-slate-800">{count.name ?? t("stock.inventory.countFallback", { code: count.id.slice(0, 6).toUpperCase() })}</p><p className="mt-0.5 text-[10px] text-slate-400">{formatDate(count.createdAt)} · {count.createdByName} · {count.items.length} item(ns)</p></div>
                </div>
                <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${statusStyle[count.status]}`}>{stockCountStatusLabels[count.status]}</span>
              </button>
              {editing?.id === count.id && <div className="border-t border-slate-100 px-4 py-4 sm:px-5">{count.status === "DRAFT" ? <CountEditor count={count} onDone={(message) => setNotice(message)} onError={(message) => setActionError(message)} /> : <CountSummary count={count} />}</div>}
            </article>
          ))}
        </div>
      )}

      {showNew && <NewCountDialog onClose={() => setShowNew(false)} onDone={(message) => setNotice(message)} onError={(message) => setActionError(message)} />}
    </section>
  );
}

function CountEditor({ count, onDone, onError }: { count: StockCount; onDone: (message: string) => void; onError: (message: string) => void }) {
  const t = useT();
  const { data: products } = useProducts();
  const addItems = useAddCountItems();
  const complete = useCompleteStockCount();
  const cancel = useCancelStockCount();
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const trackStock = useMemo(() => (products ?? []).filter((product) => product.trackStock && product.active), [products]);
  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    return q ? trackStock.filter((product) => product.name.toLocaleLowerCase("pt-BR").includes(q)) : trackStock;
  }, [trackStock, search]);
  const counted = trackStock.filter((product) => {
    const value = quantities[product.id];
    return value !== undefined && value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
  });

  async function saveAndComplete() {
    const items = counted.map((product) => ({ productId: product.id, countedStock: Math.max(0, Math.trunc(Number(quantities[product.id]))) }));
    if (!items.length) { onError(t("stock.inventory.errors.empty")); return; }
    try {
      await addItems.mutateAsync({ id: count.id, items });
      await complete.mutateAsync(count.id);
      onDone(t("stock.inventory.completed"));
    } catch (requestError) {
      onError(requestError instanceof Error ? requestError.message : t("stock.inventory.errors.complete"));
    }
  }

  return (
    <div>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-bold text-slate-500">
        <li className="flex items-center gap-1.5"><span className="flex size-5 items-center justify-center rounded-full bg-orange-600 text-[10px] font-black text-white">1</span>Conte na prateleira</li>
        <li className="flex items-center gap-1.5"><span className="flex size-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-black text-slate-600">2</span>Confira as diferenças</li>
        <li className="flex items-center gap-1.5"><span className="flex size-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-black text-slate-600">3</span>Conclua — o ajuste é automático</li>
        <li className="ml-auto text-slate-400">{counted.length} de {trackStock.length} contado(s)</li>
      </ol>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={counted.length} aria-valuemax={trackStock.length}>
        <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${trackStock.length ? (counted.length / trackStock.length) * 100 : 0}%` }} />
      </div>
      <p className="mt-3 text-xs font-semibold text-slate-600">{t("stock.inventory.editorHint")}</p>
      <label className="relative mt-3 block"><span className="sr-only">{t("stock.inventory.searchLabel")}</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("stock.inventory.searchPlaceholder")} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:border-orange-300 focus:bg-white" /></label>
      <div className="mt-3 max-h-[min(60vh,32rem)] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
        {visible.map((product) => {
          const value = quantities[product.id];
          const numericValue = value === undefined || value === "" ? null : Number(value);
          const difference = numericValue === null || !Number.isFinite(numericValue) ? null : Math.trunc(numericValue) - product.stock;
          return <div key={product.id} className="flex items-center gap-3 p-3 sm:p-3.5"><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{product.name}</p><p className="mt-1 text-[10px] text-slate-500">SKU {product.sku} · <span className="font-semibold">{t("stock.inventory.system")}: {product.stock} un.</span></p>{difference !== null && <p className={`mt-1 text-[10px] font-bold ${difference === 0 ? "text-green-700" : "text-amber-700"}`}>{difference === 0 ? t("stock.inventory.noDifference") : t("stock.inventory.difference", { count: `${difference > 0 ? "+" : ""}${difference}` })}</p>}</div><label className="flex shrink-0 flex-col items-start gap-1 text-[10px] font-bold text-slate-600">{t("stock.inventory.counted")}<input type="number" inputMode="numeric" min={0} value={value ?? ""} onChange={(event) => setQuantities((current) => ({ ...current, [product.id]: event.target.value }))} className="h-11 w-24 rounded-xl border border-slate-200 bg-white px-3 text-base font-bold tabular-nums text-slate-900 focus:border-orange-400 focus:outline-none focus:ring-4 focus:ring-orange-100" /></label></div>;
        })}
        {!visible.length && <p className="p-4 text-center text-xs text-slate-400">{trackStock.length ? "Nenhum produto encontrado." : "Nenhum produto com controle de estoque."}</p>}
      </div>
      <div className="mt-4 flex flex-col-reverse justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-[10px] font-semibold text-slate-500">{t("stock.inventory.countedSummary", { count: counted.length })}</p>
        <div className="flex flex-wrap justify-end gap-2">
        {count.items.length === 0 && <button type="button" onClick={() => void cancel.mutateAsync(count.id).then(() => onDone(t("stock.inventory.cancelled"))).catch((requestError: unknown) => onError(requestError instanceof Error ? requestError.message : t("stock.inventory.errors.generic")))} className="h-10 rounded-xl border border-red-200 px-4 text-xs font-bold text-red-600 hover:bg-red-50">{t("stock.inventory.cancelCount")}</button>}
        <button type="button" disabled={addItems.isPending || complete.isPending || !counted.length} onClick={() => void saveAndComplete()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-green-600 px-4 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50">{(addItems.isPending || complete.isPending) && <LoaderCircle className="size-3.5 animate-spin" />}<CheckCircle2 className="size-3.5" />{t("stock.inventory.complete", { count: counted.length })}</button>
        </div>
      </div>
    </div>
  );
}

function CountSummary({ count }: { count: StockCount }) {
  const { formatDate } = useFormatters();
  const t = useT();
  const differences = count.items.filter((item) => item.difference !== 0);
  return <div><p className="text-xs text-slate-600">{count.completedByName ? `Concluída por ${count.completedByName}` : "Concluída"}{count.completedAt ? ` em ${formatDate(count.completedAt)}` : ""}.</p><div className="mt-3 max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">{count.items.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-slate-800">{item.product.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{t("stock.inventory.system")} {item.expectedStock} · {t("stock.inventory.countedDiff")} {item.countedStock}</p></div><span className={`text-xs font-black ${item.difference === 0 ? "text-green-600" : item.difference < 0 ? "text-red-600" : "text-amber-600"}`}>{item.difference === 0 ? t("stock.inventory.summary.ok") : `${item.difference > 0 ? "+" : ""}${item.difference} un.`}</span></div>)}</div>{differences.length > 0 && <p className="mt-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500">{differences.length} item(ns) com diferença — ajustados com movimento justificado no histórico de estoque.</p>}</div>;
}

function NewCountDialog({ onClose, onDone, onError }: { onClose: () => void; onDone: (message: string) => void; onError: (message: string) => void }) {
  const t = useT();
  const create = useCreateStockCount();
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const count = await create.mutateAsync({ name: name.trim() || undefined, notes: notes.trim() || undefined });
      onClose();
      onDone(t("stock.inventory.started", { code: count.id.slice(0, 6).toUpperCase() }));
    } catch (requestError) {
      onError(requestError instanceof Error ? requestError.message : t("stock.inventory.errors.create"));
    }
  }
  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"><div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">{t("stock.inventory.title")}</p><h2 className="mt-1 text-lg font-black text-slate-950">{t("stock.inventory.new")}</h2></div><button type="button" onClick={onClose} aria-label="Fechar" className="flex size-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"><X className="size-4" /></button></div><form onSubmit={(event) => void submit(event)} className="mt-4 space-y-3"><label className="block text-xs font-bold text-slate-700">{t("stock.inventory.newDialog.name")}<input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("stock.inventory.newDialog.namePlaceholder")} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm" /></label><label className="block text-xs font-bold text-slate-700">{t("stock.inventory.newDialog.notes")}<textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} placeholder={t("stock.inventory.newDialog.notesPlaceholder")} className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 p-3 text-xs" /></label><div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50">{t("stock.inventory.newDialog.cancel")}</button><button type="submit" disabled={create.isPending} className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white disabled:opacity-50">{create.isPending && <LoaderCircle className="size-3.5 animate-spin" />}Criar contagem</button></div></form></div></div>;
}

function Empty() {
  const t = useT();
  return <div className="mt-3 flex min-h-48 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white p-8 text-center"><PackageCheck className="size-8 text-slate-300" /><h2 className="mt-3 text-sm font-black text-slate-900">{t("stock.inventory.emptyState.title")}</h2><p className="mt-1 max-w-sm text-xs text-slate-500">{t("stock.inventory.emptyState.hint")}</p></div>;
}
