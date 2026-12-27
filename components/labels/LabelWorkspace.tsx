"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Barcode, Check, ChevronDown, LoaderCircle, Printer, Ruler, Search, Trash2, X } from "lucide-react";
import { useProducts } from "@/features/products/hooks/useProducts";
import { useFormatters, useT } from "@/i18n/provider";
import { barcodeFits, LABEL_SIZES, labelCode, MAX_LABELS, validLabelSize, type LabelItem, type LabelPaper } from "@/lib/labels";
import LabelPreview from "./LabelPreview";
import { submitPrintJob } from "@/lib/printing/service";
import { printErrorMessage, printResultMessage } from "@/lib/printing/messages";
import { usePrintScope } from "@/lib/printing/scope";
import { savePrintPreferences } from "@/lib/printing/preferences";
import { usePrintPreferences } from "@/lib/printing/use-print-preferences";
import PrintDialog from "@/components/printing/PrintDialog";
import PrintSettings from "@/components/printing/PrintSettings";

const inputClass = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";
const panelClass = "rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";

export default function LabelWorkspace() {
  const t = useT();
  const scope = usePrintScope();
  const { formatCurrency } = useFormatters();
  const { data: products = [], isLoading, error, refetch } = useProducts();
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const preferences = usePrintPreferences();
  const [customSize, setCustomSize] = useState(false);
  const [draftWidth, setDraftWidth] = useState<string | null>(null);
  const [draftHeight, setDraftHeight] = useState<string | null>(null);
  const width = draftWidth ?? String(preferences.labelWidth / 10);
  const height = draftHeight ?? String(preferences.labelHeight / 10);
  const paper = preferences.labelPaper;
  const presetKey = `${Number(width) * 10}x${Number(height) * 10}`;
  const preset = !customSize && LABEL_SIZES.some(item => `${item.width}x${item.height}` === presetKey) ? presetKey : "custom";
  const [printing, setPrinting] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [printError, setPrintError] = useState("");
  const [printStatus, setPrintStatus] = useState("");
  const size = { width: Number(width) * 10, height: Number(height) * 10 };
  const validSize = validLabelSize(size);
  const selected: LabelItem[] = products.flatMap((product) => {
    const code = labelCode(product);
    return quantities[product.id] !== undefined && code ? [{ id: product.id, name: product.name, productCode: product.sku, code, price: formatCurrency(product.price), quantity: quantities[product.id] }] : [];
  });
  const total = selected.reduce((sum, item) => sum + item.quantity, 0);
  const invalidQuantity = selected.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1);
  const tooNarrow = validSize && selected.some((item) => !barcodeFits(item.code, size.width));
  const canPrint = selected.length > 0 && validSize && !invalidQuantity && total <= MAX_LABELS && !tooNarrow && !printing && !error;
  const visible = products.filter((product) => `${product.name} ${product.sku} ${product.barcode ?? ""}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const preview = selected[0];

  function chooseSize(value: string) {
    setCustomSize(value === "custom");
    if (value === "custom") return;
    const [nextWidth, nextHeight] = value.split("x").map(Number);
    setDraftWidth(null); setDraftHeight(null);
    persist({ labelWidth: nextWidth, labelHeight: nextHeight });
  }

  function persist(patch: Parameters<typeof savePrintPreferences>[0]) {
    try { savePrintPreferences(patch, scope); }
    catch { setPrintStatus(t("labels.settingsError")); }
  }
  function changeDimension(axis: "width" | "height", value: string) {
    if (axis === "width") setDraftWidth(value); else setDraftHeight(value);
    const next = { width: Number(axis === "width" ? value : width) * 10, height: Number(axis === "height" ? value : height) * 10 };
    if (validLabelSize(next)) persist({ labelWidth: next.width, labelHeight: next.height });
  }

  function toggle(id: string) {
    setQuantities((current) => {
      const next = { ...current };
      if (next[id] !== undefined) delete next[id];
      else next[id] = 1;
      return next;
    });
  }

  async function handlePrint(pdfOnly: boolean) {
    if (!canPrint) return;
    setPrinting(true);
    setPrintError("");
    setPrintStatus("");
    try {
      try { savePrintPreferences({ labelWidth: size.width, labelHeight: size.height, labelPaper: paper }, scope); }
      catch { setPrintStatus(t("labels.settingsError")); }
      const result = await submitPrintJob({ kind: "label", items: selected, size, paper }, { scope, pdfOnly });
      setPrintStatus(printResultMessage(t, result));
    } catch (cause) {
      const message = printErrorMessage(t, cause);
      setPrintError(message);
      throw new Error(message, { cause });
    } finally {
      setPrinting(false);
    }
  }

  const formatFields = <LabelFormatFields preset={preset} width={width} height={height} paper={paper} onPresetChange={chooseSize} onPaperChange={value => persist({ labelPaper: value })} onDimensionChange={changeDimension} />;

  return (
    <section className="relative mx-auto max-w-7xl">
      <header className="flex flex-wrap items-start justify-between gap-4 sm:pr-64">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">{t("navigation.groups.supplies")}</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-950 sm:text-3xl"><Barcode className="size-7 text-orange-600" />{t("labels.title")}</h1>
          <p className="mt-2 max-w-xl text-sm text-slate-500">{t("labels.subtitle")}</p>
        </div>

      </header>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]">
          <div className={`${panelClass} lg:col-start-1 lg:row-start-1`}>
            <h2 className="text-sm font-bold text-slate-900">{t("labels.products")}</h2>
            <div className="relative mt-3"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 size-4 text-slate-400" /><label><span className="sr-only">{t("labels.search")}</span><input ref={searchInput} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("labels.search")} className={`${inputClass} pl-9 pr-11`} /></label>{search && <button type="button" aria-label={t("labels.clearSearch")} onClick={() => { setSearch(""); searchInput.current?.focus(); }} className="absolute right-0 top-0 flex size-11 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-orange-600"><X className="size-4" /></button>}</div>
            <div className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {isLoading && <p role="status" className="py-6 text-center text-sm text-slate-500">{t("labels.loading")}</p>}
              {error && <div role="alert" className="py-4 text-sm text-red-700">{t("labels.loadError")} <button onClick={() => void refetch()} className="cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-orange-600 font-bold underline hover:text-red-900">{t("labels.retry")}</button></div>}
              {!isLoading && !error && !visible.length && <p className="py-6 text-center text-sm text-slate-500">{t("labels.noProducts")}</p>}
              {visible.map((product) => {
                const code = labelCode(product);
                const checked = quantities[product.id] !== undefined;
                return <div key={product.id} className="flex items-center gap-3 py-3">
                  <input type="checkbox" checked={checked} disabled={!code} onChange={() => toggle(product.id)} aria-label={t("labels.selectProduct", { name: product.name })} className="size-4 shrink-0 cursor-pointer accent-orange-600 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed" />
                  <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold text-slate-800">{product.name}</p><p className="mt-0.5 break-all font-mono text-xs text-slate-500">{code ?? t("labels.missingCode")}</p></div>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-slate-800">{formatCurrency(product.price)}</span>
                  {!code ? <Link href={`/produtos?acao=editar&id=${encodeURIComponent(product.id)}`} className="shrink-0 text-xs font-bold text-orange-700 underline">{t("labels.edit")}</Link> : checked && <Check className="size-4 shrink-0 text-orange-600" />}
                </div>;
              })}
            </div>
            <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">{t("labels.codeHint")}</p>
          </div>

        <aside className="min-w-0 lg:sticky lg:top-5 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4"><h2 className="text-sm font-bold">{t("labels.preview")}</h2><span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600">{validSize ? `${width} × ${height} cm` : "—"}</span></div>
            <div className="flex min-h-80 items-center overflow-auto p-8" style={{ backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)", backgroundSize: "12px 12px" }}>
              {preview ? <LabelPreview item={preview} size={size} /> : <div className="mx-auto max-w-60 text-center"><Barcode className="mx-auto size-12 text-slate-300" /><p className="mt-3 text-sm leading-6 text-slate-500">{t("labels.emptyPreview")}</p></div>}
            </div>
            <p className="border-t border-slate-200 bg-white px-5 py-3 text-xs leading-5 text-slate-500">{t("labels.previewHint")}</p>
          </div>
          <div className="mt-4"><PrintSettings kind="label" /></div>
          <p className="mt-4 text-xs leading-5 text-slate-500">{t("labels.printHint")}</p>
          {(invalidQuantity || total > MAX_LABELS) && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{t("labels.quantityError", { max: MAX_LABELS })}</p>}
          {tooNarrow && <p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">{t("labels.narrowError")}</p>}
          {printError && <p role="alert" className="mt-3 text-xs font-semibold text-red-700">{printError}</p>}
          <p role="status" aria-live="polite" className="mt-3 min-h-5 text-xs text-slate-600">{printStatus}</p>
        </aside>

          <details
            open={formatOpen || !validSize}
            onToggle={(event) => setFormatOpen(event.currentTarget.open)}
            className="group rounded-2xl border border-slate-200 bg-white lg:col-start-1"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="flex items-center gap-2 text-sm font-bold text-slate-900"><Ruler className="size-4 text-orange-600" />{t("labels.dimensions")}</span>
                <span className="mt-0.5 block text-[11px] text-slate-500">{t("labels.formatSummary", { size: validSize ? `${width} × ${height} cm` : "—", paper: paper === "a4" ? t("labels.a4") : paper === "continuous" ? t("labels.continuous") : t("labels.roll") })}</span>
              </span>
              <ChevronDown className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="border-t border-slate-100 p-4 pt-0 sm:p-5 sm:pt-0">
              {formatFields}
              <p className="mt-3 text-xs leading-5 text-slate-500">{paper === "a4" ? t("labels.a4Hint") : paper === "continuous" ? t("labels.continuousHint") : t("labels.rollHint")}</p>
              {!validSize && <p role="alert" className="mt-3 text-xs font-semibold text-red-700">{t("labels.invalidSize")}</p>}
            </div>
          </details>

          {selected.length > 0 && <div className={`${panelClass} lg:col-start-1`}>
            <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-bold">{t("labels.queue")}</h2><button onClick={() => setQuantities({})} className="min-h-11 cursor-pointer rounded px-2 text-xs font-semibold text-slate-500 underline hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-orange-600">{t("labels.clear")}</button></div>
            <div className="mt-3 divide-y divide-slate-100">{selected.map((item) => <div key={item.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{item.name}</p><p className="break-all font-mono text-xs text-slate-500">{item.productCode}</p></div>
              <label className="w-20 shrink-0"><span className="sr-only">{t("labels.quantity", { name: item.name })}</span><input type="number" min="1" max={MAX_LABELS} step="1" value={item.quantity || ""} onChange={(event) => setQuantities((current) => ({ ...current, [item.id]: Number(event.target.value) }))} className={inputClass} /></label>
              <button onClick={() => toggle(item.id)} aria-label={t("labels.remove", { name: item.name })} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 className="size-4" /></button>
            </div>)}</div>
            <p className="mt-3 border-t pt-3 text-xs font-semibold text-slate-600" aria-live="polite">{t("labels.total", { count: total })}</p>
          </div>}
      </div>
      <div className="sticky bottom-3 z-10 mt-5 sm:absolute sm:right-0 sm:top-0 sm:mt-0">
        <button type="button" onClick={() => setPrintDialogOpen(true)} disabled={!canPrint} className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 shadow-lg shadow-orange-200 sm:w-auto sm:shadow-none text-sm font-bold text-white hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:cursor-not-allowed disabled:opacity-40">
          {printing ? <LoaderCircle className="size-4 animate-spin" /> : <Printer className="size-4" />}{t("labels.print", { count: total })}
        </button>
      </div>
      {printDialogOpen && <PrintDialog kind="label" title={t("labels.dialog.labelTitle")} onClose={() => setPrintDialogOpen(false)} onConfirm={handlePrint} canConfirm={Boolean(canPrint)}>
        <section className={panelClass}><h3 className="text-sm font-bold">{t("labels.dimensions")}</h3>{formatFields}
          <p className="mt-3 text-xs text-slate-500">{paper === "a4" ? t("labels.a4Hint") : paper === "continuous" ? t("labels.continuousHint") : t("labels.rollHint")}</p>
          {!validSize && <p role="alert" className="mt-2 text-xs text-red-700">{t("labels.invalidSize")}</p>}
          {tooNarrow && <p role="alert" className="mt-2 text-xs text-red-700">{t("labels.narrowError")}</p>}
        </section>
        <section className={panelClass}><h3 className="text-sm font-bold">{t("labels.total", { count: total })}</h3><div className="mt-3 max-h-48 divide-y divide-slate-100 overflow-y-auto">{selected.map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-2 text-xs"><p className="min-w-0 break-words font-semibold">{item.name}</p><label className="w-20 shrink-0"><span className="sr-only">{t("labels.quantity", { name: item.name })}</span><input type="number" min="1" max={MAX_LABELS} step="1" value={item.quantity || ""} onChange={event => setQuantities(current => ({ ...current, [item.id]: Number(event.target.value) }))} className={inputClass} /></label></div>)}</div>
          {(invalidQuantity || total > MAX_LABELS) && <p role="alert" className="mt-2 text-xs text-red-700">{t("labels.quantityError", { max: MAX_LABELS })}</p>}
        </section>
        <section className={panelClass}><h3 className="text-sm font-bold">{t("labels.preview")}</h3><div className="mt-3 overflow-auto bg-slate-100 p-4">{preview && <LabelPreview item={preview} size={size} />}</div></section>
      </PrintDialog>}
    </section>
  );
}

function LabelFormatFields({ preset, width, height, paper, onPresetChange, onPaperChange, onDimensionChange }: {
  preset: string; width: string; height: string; paper: LabelPaper;
  onPresetChange: (value: string) => void; onPaperChange: (value: LabelPaper) => void;
  onDimensionChange: (axis: "width" | "height", value: string) => void;
}) {
  const t = useT();
  return (<div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-slate-600"><span>{t("labels.size")}</span><select value={preset} onChange={(event) => onPresetChange(event.target.value)} className={inputClass}>{LABEL_SIZES.map((item) => <option key={`${item.width}x${item.height}`} value={`${item.width}x${item.height}`}>{item.width / 10} × {item.height / 10} cm</option>)}<option value="custom">{t("labels.custom")}</option></select></label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-600"><span>{t("labels.paper")}</span><select value={paper} onChange={(event) => onPaperChange(event.target.value as LabelPaper)} className={inputClass}><option value="continuous">{t("labels.continuous")}</option><option value="roll">{t("labels.roll")}</option><option value="a4">{t("labels.a4")}</option></select></label>
              {preset === "custom" && <>
                <label className="space-y-1.5 text-xs font-semibold text-slate-600"><span>{t("labels.width")}</span><input type="number" min="3" max="20" step="0.1" value={width} onChange={(event) => onDimensionChange("width", event.target.value)} className={inputClass} /></label>
                <label className="space-y-1.5 text-xs font-semibold text-slate-600"><span>{t("labels.height")}</span><input type="number" min="2" max="20" step="0.1" value={height} onChange={(event) => onDimensionChange("height", event.target.value)} className={inputClass} /></label>
              </>}
            </div>);
}
