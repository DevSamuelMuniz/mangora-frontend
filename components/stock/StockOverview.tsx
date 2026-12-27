"use client";

import { useFormatters } from "@/i18n/provider";

import Link from "next/link";
import { useI18n, useT } from "@/i18n/provider";
import { useMemo, useState } from "react";
import {
  Truck,
  AlertTriangle,
  ArrowDownToLine,
  ArrowDownRight,
  ArrowRightLeft,
  ArrowUpRight,
  Boxes,
  ClipboardCheck,
  CircleDollarSign,
  LoaderCircle,
  PackageCheck,
  PackageX,
  RefreshCw,
  Search,
} from "lucide-react";

import type { StockOverviewResponse } from "@/types/stock";

import { useStockOverview } from "@/features/stock/hooks/useStockOverview";
import {
  FilterBar,
  FilterChips,
  MoreActionLink,
  MoreActions,
  PageHeader,
  StatStrip,
  filterInputClassName,
  filterSelectClassName,
  primaryActionClassName,
  secondaryActionClassName,
} from "@/components/shared/PageLayout";

type StockSituation = "normal" | "low" | "out" | "all";
const emptyOverview: StockOverviewResponse = {
  products: [],
  movements: [],
  summary: { totalUnits: 0, inventoryValue: 0, lowStockCount: 0, outOfStockCount: 0 },
};

export default function StockOverview() {
  const { formatCurrency, formatDateTime } = useFormatters();
  const t = useT();
  const { locale } = useI18n();
  const { data: overview = emptyOverview, isLoading: loading, error, refetch: loadOverview } = useStockOverview();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [situation, setSituation] = useState<StockSituation>("all");

  const errorMessage = error instanceof Error ? error.message : "";

  const categories = useMemo(
    () => Array.from(new Set(overview.products.map((product) => product.category))).sort(),
    [overview.products],
  );
  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");
    return overview.products.filter((product) => {
      const productSituation = getStockSituation(product.stock - product.reservedStock, product.minimumStock);
      return (
        (!normalizedSearch || `${product.name} ${product.sku}`.toLocaleLowerCase("pt-BR").includes(normalizedSearch)) &&
        (category === "all" || product.category === category) &&
        (situation === "all" || productSituation === situation)
      );
    });
  }, [category, overview.products, search, situation]);

  const situationCounts = useMemo(() => {
    const counts = { all: overview.products.length, normal: 0, low: 0, out: 0 };
    for (const product of overview.products) {
      counts[getStockSituation(product.stock - product.reservedStock, product.minimumStock)] += 1;
    }
    return counts;
  }, [overview.products]);
  const needsAttention = overview.summary.lowStockCount + overview.summary.outOfStockCount;

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setSituation("all");
  }

  return (
    <section>
      <PageHeader eyebrow="Operação" title={t("stock.title")} subtitle={t("stock.subtitle")}>
        <Link href="/estoque/entrada" className={primaryActionClassName}>
          <ArrowDownToLine className="size-4" />
          {t("stock.intake.title")}
        </Link>
        <Link href="/estoque?acao=movimentar" className={secondaryActionClassName}>
          <ArrowRightLeft className="size-4" />
          {t("stock.actions.move")}
        </Link>
        <MoreActions label={t("common.actions.more")}>
          <MoreActionLink href="/estoque/inventario" icon={ClipboardCheck} hint={t("stock.shortcuts.inventoryHint")}>
            {t("stock.shortcuts.inventory")}
          </MoreActionLink>
          <MoreActionLink href="/estoque/lotes" icon={Boxes} hint={t("stock.shortcuts.batchesHint")}>
            {t("stock.shortcuts.batches")}
          </MoreActionLink>
          <MoreActionLink href="/estoque?acao=transferir" icon={ArrowRightLeft}>
            {t("stock.actions.transfer")}
          </MoreActionLink>
          <MoreActionLink href="/estoque/transferencias" icon={Truck}>
            {t("stock.actions.viewTransfers")}
          </MoreActionLink>
          <MoreActionLink href="/dados" icon={PackageCheck}>
            {t("stock.intake.importCsv")}
          </MoreActionLink>
        </MoreActions>
      </PageHeader>

      <StatStrip
        items={[
          { icon: Boxes, label: t("stock.metrics.units"), value: String(overview.summary.totalUnits) },
          {
            icon: CircleDollarSign,
            label: t("stock.metrics.value"),
            value: formatCurrency(overview.summary.inventoryValue, locale),
            iconClassName: "bg-yellow-50 text-yellow-600",
          },
          {
            icon: AlertTriangle,
            label: t("stock.filters.low"),
            value: String(overview.summary.lowStockCount),
            iconClassName: "bg-amber-50 text-amber-600",
            onClick: () => setSituation(situation === "low" ? "all" : "low"),
            active: situation === "low",
          },
          {
            icon: PackageX,
            label: t("stock.outOfStock"),
            value: String(overview.summary.outOfStockCount),
            iconClassName: "bg-red-50 text-red-600",
            onClick: () => setSituation(situation === "out" ? "all" : "out"),
            active: situation === "out",
          },
        ]}
      />

      {needsAttention > 0 && situation === "all" && (
        <button
          type="button"
          onClick={() => setSituation(overview.summary.outOfStockCount > 0 ? "out" : "low")}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left transition hover:bg-amber-100/70"
        >
          <AlertTriangle className="size-4 shrink-0 text-amber-600" />
          <span className="flex-1 text-xs font-semibold text-amber-900">
            {overview.summary.outOfStockCount > 0
              ? `${overview.summary.outOfStockCount} item(ns) sem estoque`
              : `${overview.summary.lowStockCount} item(ns) com estoque baixo`}
            {overview.summary.outOfStockCount > 0 && overview.summary.lowStockCount > 0
              ? ` e ${overview.summary.lowStockCount} com estoque baixo`
              : ""}
            {" — toque para ver só eles e repor."}
          </span>
          <span className="shrink-0 text-xs font-black text-amber-800">Ver agora</span>
        </button>
      )}

      {errorMessage && overview.products.length > 0 && <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"><span>{errorMessage}</span><button type="button" onClick={() => void loadOverview()} className="font-bold underline">{t("stock.actions.retry")}</button></div>}

      <div className="mt-3 grid items-start gap-3 xl:grid-cols-[1.6fr_0.65fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <FilterBar>
            <label className="relative">
              <span className="sr-only">{t("stock.search.label")}</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("stock.search.placeholder")} className={filterInputClassName} />
            </label>
            <label>
              <span className="sr-only">{t("stock.filters.category")}</span>
              <select value={category} onChange={(event) => setCategory(event.target.value)} className={filterSelectClassName}>
                <option value="all">{t("stock.filters.categoryAll")}</option>
                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <FilterChips
              label={t("stock.filters.situation")}
              value={situation}
              onChange={setSituation}
              options={[
                { value: "all", label: "Todos", count: situationCounts.all },
                { value: "normal", label: t("stock.filters.normal"), count: situationCounts.normal },
                { value: "low", label: t("stock.filters.low"), count: situationCounts.low },
                { value: "out", label: t("stock.filters.out"), count: situationCounts.out },
              ]}
            />
            <span className="ml-auto text-[11px] font-semibold text-slate-400">{filteredProducts.length} item(ns)</span>
          </FilterBar>
          {loading ? (
            <div className="flex min-h-80 items-center justify-center"><LoaderCircle className="size-5 animate-spin text-orange-600" /><span className="ml-2 text-xs font-semibold text-slate-500">{t("stock.loading")}</span></div>
          ) : errorMessage && overview.products.length === 0 ? (
            <div className="flex min-h-80 flex-col items-center justify-center p-8 text-center"><AlertTriangle className="size-6 text-red-400" /><h2 className="mt-3 text-sm font-bold text-slate-900">{t("stock.loadFailed")}</h2><p className="mt-1 text-xs text-slate-500">{errorMessage}</p><button type="button" onClick={() => void loadOverview()} className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold text-orange-600"><RefreshCw className="size-3.5" />{t("stock.actions.retry")}</button></div>
          ) : filteredProducts.length ? (
            <div className="overflow-x-auto"><table className="mangora-card-table w-full min-w-[720px] border-collapse text-left"><thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500"><tr><th className="px-5 py-3">{t("stock.table.product")}</th><th className="px-4 py-3">{t("stock.table.price")}</th><th className="px-4 py-3">{t("stock.title")}</th><th className="px-4 py-3">{t("stock.table.level")}</th><th className="px-4 py-3">{t("stock.table.value")}</th><th className="px-4 py-3">{t("stock.table.action")}</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredProducts.map((product) => { const availableStock = product.stock - product.reservedStock; const stockSituation = getStockSituation(availableStock, product.minimumStock); const percentage = product.minimumStock > 0 ? Math.min((availableStock / product.minimumStock) * 100, 100) : 100; const status = getSituationStyle(stockSituation, t); return <tr key={product.id} className="transition hover:bg-slate-50"><td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><Boxes className="size-4" /></div><div className="min-w-0"><p className="max-w-56 truncate text-xs font-bold text-slate-800">{product.name}</p><p className="mt-1 text-[10px] text-slate-400">{product.sku} · {product.category}{!product.active && ` · ${t("products.status.inactive")}`}</p></div></div></td><td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{formatCurrency(product.price, locale)}</td><td className="px-4 py-3.5"><p className={`text-xs font-black ${status.textClassName}`}>{availableStock} {t("stock.table.availableShort")}</p><p className="mt-1 text-[9px] text-slate-400">{t("stock.table.physicalShort")}: {product.stock} · {t("stock.table.reservedShort")}: {product.reservedStock}</p></td><td className="px-4 py-3.5"><div className="w-28"><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${status.barClassName}`} style={{ width: `${percentage}%` }} /></div><p className={`mt-1.5 text-[9px] font-bold ${status.textClassName}`}>{status.label}</p></div></td><td className="px-4 py-3.5 text-xs font-black text-slate-900">{formatCurrency(product.stock * product.price, locale)}</td><td className="px-4 py-3.5"><Link href={`/estoque?acao=movimentar&productId=${product.id}`} className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold text-orange-600 hover:bg-orange-50">Movimentar</Link></td></tr>; })}</tbody></table></div>
          ) : (
            <div className="flex min-h-80 flex-col items-center justify-center p-8 text-center"><PackageCheck className="size-6 text-slate-300" /><h2 className="mt-3 text-sm font-bold text-slate-900">{t("stock.empty.title")}</h2><p className="mt-1 text-xs text-slate-500">{overview.products.length === 0 ? t("stock.empty.hintFirst") : t("stock.empty.hint")}</p>{overview.products.length === 0 ? <Link href="/produtos?acao=novo" className="mt-4 inline-flex h-10 items-center rounded-xl bg-orange-600 px-4 text-xs font-bold text-white">{t("stock.actions.registerProduct")}</Link> : <button type="button" onClick={clearFilters} className="mt-4 h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-orange-600 hover:bg-orange-50">{t("stock.actions.clearFilters")}</button>}</div>
          )}
        </div>

        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-200 px-4 py-4"><h2 className="text-sm font-bold text-slate-950">{t("stock.movements.title")}</h2><p className="mt-0.5 text-[10px] text-slate-400">{t("stock.movements.subtitle")}</p></div>{overview.movements.length ? <div className="divide-y divide-slate-100">{overview.movements.map((movement) => { const isPositive = movement.quantity >= 0; const MovementIcon = isPositive ? ArrowUpRight : ArrowDownRight; const adjustment = movement.type === "ADJUSTMENT"; return <div key={movement.id} className="flex items-center gap-3 px-4 py-3.5"><div className={`flex size-8 shrink-0 items-center justify-center rounded-xl ${adjustment ? "bg-amber-50 text-amber-600" : isPositive ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"}`}><MovementIcon className="size-3.5" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{movement.product.name}</p><p className="mt-1 truncate text-[9px] text-slate-400">{movement.reason} · {formatDateTime(new Date(movement.createdAt))}</p><p className="mt-0.5 truncate text-[9px] text-slate-400">Por {movement.createdByName}</p></div><div className="shrink-0 text-right"><p className={`text-xs font-black ${movement.quantity > 0 ? "text-green-600" : movement.quantity < 0 ? "text-red-600" : "text-slate-500"}`}>{movement.quantity > 0 ? "+" : ""}{movement.quantity}</p><p className="mt-1 text-[9px] text-slate-400">{movementTypeLabel(movement.type, t)}</p></div></div>; })}</div> : <div className="flex min-h-44 flex-col items-center justify-center p-6 text-center"><ArrowRightLeft className="size-5 text-slate-300" /><p className="mt-2 text-xs font-semibold text-slate-500">{t("stock.movements.empty")}</p></div>}</article>
      </div>
    </section>
  );
}

function getStockSituation(stock: number, minimumStock: number): Exclude<StockSituation, "all"> { if (stock === 0) return "out"; if (stock <= minimumStock) return "low"; return "normal"; }
function getSituationStyle(situation: Exclude<StockSituation, "all">, t: (key: string) => string) { if (situation === "out") return { label: t("stock.filters.out"), textClassName: "text-red-600", barClassName: "bg-red-500" }; if (situation === "low") return { label: t("stock.filters.low"), textClassName: "text-amber-600", barClassName: "bg-amber-500" }; return { label: t("stock.filters.normal"), textClassName: "text-green-600", barClassName: "bg-green-500" }; }
function movementTypeLabel(type: "ENTRY" | "EXIT" | "ADJUSTMENT" | "TRANSFER_IN" | "TRANSFER_OUT", t: (key: string) => string) { if (type === "ENTRY") return t("stock.movementTypes.ENTRY"); if (type === "EXIT") return t("stock.movementTypes.EXIT"); if (type === "TRANSFER_IN") return t("stock.movementTypes.TRANSFER_IN"); if (type === "TRANSFER_OUT") return t("stock.movementTypes.TRANSFER_OUT"); return t("stock.movementTypes.ADJUSTMENT"); }
