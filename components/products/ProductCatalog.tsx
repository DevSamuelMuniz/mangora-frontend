"use client";

import { useFormatters } from "@/i18n/provider";

import Link from "next/link";
import Image from "next/image";
import { useI18n, useT } from "@/i18n/provider";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  List,
  LoaderCircle,
  MoreHorizontal,
  Package,
  PackagePlus,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

import type { Product } from "@/types/product";

import { useDeleteProduct, useProducts } from "@/features/products/hooks/useProducts";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { FilterSelect } from "@/components/shared/FilterSelect";
import ModalDialog from "@/components/ui/ModalDialog";
import BuilderCatalogPanel from "@/components/item-builder/BuilderCatalogPanel";
import { BUILDER_KIND_META } from "@/lib/item-builder";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import type { BuilderKind } from "@/types/item-builder";

const PAGE_SIZE = 12;

type StockFilter = "all" | "available" | "low" | "out";
type StatusFilter = "all" | "active" | "inactive";

export default function ProductCatalog({
  aba = "itens",
  tipo = "PIZZA",
}: {
  aba?: string;
  tipo?: string;
} = {}) {
  const { formatCurrency } = useFormatters();
  const t = useT();
  const { locale } = useI18n();
  const { data: products = [], isLoading: loading, error, refetch: loadProducts } = useProducts();
  const deleteProduct = useDeleteProduct();
  const { data: company } = useCompanySettings();
  const segment = normalizeSegment(company?.presetSegment ?? company?.segment);
  const modules = useMemo(
    () => resolveModules(segment, company?.modules),
    [segment, company?.modules],
  );
  // Montador vive dentro do Cardápio (aba própria), só restaurante com módulo.
  const builderEnabled = Boolean(company) && segment === "RESTAURANT" && modules.has("pizzaBuilder");
  const showBuilder = builderEnabled && aba === "montador";
  const builderKind: BuilderKind =
    tipo === "BURGER" || tipo === "SUSHI" || tipo === "LUNCH" || tipo === "GENERIC"
      ? tipo
      : "PIZZA";
  const builderCount = products.filter((product) => product.builderKind).length;
  const [actionError, setActionError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<"list" | "cards">("list");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [actionsProduct, setActionsProduct] = useState<Product | null>(null);

  const errorMessage = actionError || (error instanceof Error ? error.message : "");

  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category))).sort(),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");

    return products.filter((product) => {
      const matchesSearch =
        !normalizedSearch ||
        product.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch) ||
        product.sku.toLocaleLowerCase("pt-BR").includes(normalizedSearch) ||
        product.barcode?.toLocaleLowerCase("pt-BR").includes(normalizedSearch);
      const matchesCategory = category === "all" || product.category === category;
      const matchesStatus =
        status === "all" || (status === "active" ? product.active : !product.active);
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "available" && product.trackStock && product.stock - product.reservedStock > product.minimumStock) ||
        (stockFilter === "low" && product.trackStock && product.stock - product.reservedStock > 0 && product.stock - product.reservedStock <= product.minimumStock) ||
        (stockFilter === "out" && product.trackStock && product.stock - product.reservedStock === 0);

      return matchesSearch && matchesCategory && matchesStatus && matchesStock;
    });
  }, [category, products, search, status, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visibleProducts = filteredProducts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setStatus("all");
    setStockFilter("all");
    setPage(1);
  }

  async function confirmDelete() {
    if (!productToDelete || deleteProduct.isPending) return;

    try {
      setActionError("");
      await deleteProduct.mutateAsync({ id: productToDelete.id });
      setSelectedProduct((current) => (current?.id === productToDelete.id ? null : current));
      setProductToDelete(null);
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : t("products.deleteFailed"));
    }
  }

  return (
    <>
      <section>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">{t("products.title")}</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{t("navigation.items.products")}</h1>
            <p className="mt-1 text-xs text-slate-500">{t("products.subtitle")}</p>
          </div>
          <Link href="/produtos?acao=novo" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-4 text-sm font-bold text-white shadow-lg shadow-orange-200 transition hover:-translate-y-0.5 hover:shadow-xl">
            <PackagePlus className="size-4" />
            Novo produto
          </Link>
        </div>

        {builderEnabled && (
          <nav aria-label="Cardápio" className="mt-5 flex flex-wrap items-center gap-2">
            <Link
              href="/produtos"
              aria-current={!showBuilder ? "page" : undefined}
              className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-black transition focus-visible:outline-2 focus-visible:outline-orange-600 ${!showBuilder ? "bg-slate-950 text-white shadow-lg" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
            >
              <Package className="size-4" aria-hidden="true" />
              Itens do cardápio
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${!showBuilder ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>{products.length}</span>
            </Link>
            <Link
              href={`/produtos?aba=montador&tipo=${builderKind}`}
              aria-current={showBuilder ? "page" : undefined}
              className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-black transition focus-visible:outline-2 focus-visible:outline-orange-600 ${showBuilder ? "bg-orange-600 text-white shadow-lg shadow-orange-200" : "border border-orange-200 bg-orange-50 text-orange-700 hover:bg-orange-100"}`}
            >
              <SlidersHorizontal className="size-4" aria-hidden="true" />
              Montador
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${showBuilder ? "bg-white/20 text-white" : "bg-white text-orange-600"}`}>
                {builderCount} {builderCount === 1 ? "item montável" : "itens montáveis"}
              </span>
            </Link>
            <p className="w-full text-[11px] text-slate-500 sm:w-auto sm:flex-1 sm:text-right">
              Pizza, hambúrguer, sushi, almoço ou genérico — o montador mora aqui, junto dos itens.
            </p>
          </nav>
        )}

        {showBuilder ? (
          <div className="mt-4">
            <BuilderCatalogPanel kind={builderKind} />
          </div>
        ) : (
        <>
        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(260px,1fr)_190px_150px_170px]">
            <label className="relative">
              <span className="sr-only">{t("products.search.label")}</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={t("products.search.placeholder")} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-100" />
            </label>
            <FilterSelect label={t("products.filters.category")} value={category} onChange={(value) => { setCategory(value); setPage(1); }} options={categories.map((item) => ({ value: item, label: item }))} />
            <FilterSelect label={t("products.filters.status")} value={status} onChange={(value) => { setStatus(value as StatusFilter); setPage(1); }} options={[{ value: "active", label: t("products.status.activePlural") }, { value: "inactive", label: t("products.status.inactivePlural") }]} />
            <FilterSelect label={t("products.stock.label")} value={stockFilter} onChange={(value) => { setStockFilter(value as StockFilter); setPage(1); }} options={[{ value: "available", label: t("products.stock.available") }, { value: "low", label: t("products.stock.low") }, { value: "out", label: t("products.stock.out") }]} />
          </div>
        </div>

        {categories.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Categorias do cardápio">
            {["all", ...categories].map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => { setCategory(item); setPage(1); }}
                className={`h-9 rounded-full px-3.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-orange-600 ${category === item ? "bg-orange-600 text-white shadow-md shadow-orange-200" : "border border-slate-200 bg-white text-slate-600 hover:border-orange-300 hover:text-orange-700"}`}
              >
                {item === "all" ? "Tudo" : item}
              </button>
            ))}
          </div>
        )}

        <div role="group" aria-label={t("products.viewMode.label")} className="mt-4 flex justify-end gap-1">
          {([{ mode: "list", icon: List }, { mode: "cards", icon: LayoutGrid }] as const).map(({ mode, icon: Icon }) => (
            <button key={mode} type="button" aria-pressed={viewMode === mode} onClick={() => setViewMode(mode)} className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${viewMode === mode ? "border-orange-200 bg-orange-50 text-orange-700" : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"}`}>
              <Icon aria-hidden="true" className="size-4" />{t(`products.viewMode.${mode}`)}
            </button>
          ))}
        </div>

        {errorMessage && products.length > 0 && (
          <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            <span>{errorMessage}</span>
            <button type="button" onClick={() => void loadProducts()} className="shrink-0 font-bold underline">{t("products.actions.retry")}</button>
          </div>
        )}

        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex min-h-80 items-center justify-center text-slate-500">
              <LoaderCircle className="size-5 animate-spin text-orange-600" />
              <span className="ml-2 text-xs font-semibold">{t("products.loading")}</span>
            </div>
          ) : errorMessage && products.length === 0 ? (
            <div className="flex min-h-80 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-red-50 text-red-600"><AlertTriangle className="size-5" /></div>
              <h2 className="mt-4 text-sm font-bold text-slate-900">{t("products.loadFailed")}</h2>
              <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{errorMessage}</p>
              <button type="button" onClick={() => void loadProducts()} className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold text-orange-600 hover:bg-orange-50"><RefreshCw className="size-3.5" />{t("products.actions.retry")}</button>
            </div>
          ) : visibleProducts.length > 0 ? (
            <>
              {viewMode === "cards" ? (
                <div className="grid gap-4 bg-slate-50/60 p-4 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleProducts.map((product) => {
                    const availableStock = product.stock - product.reservedStock;
                    const lowStock = product.trackStock && availableStock <= product.minimumStock;
                    return (
                      <article key={product.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <button type="button" onClick={() => setSelectedProduct(product)} aria-label={`${t("products.actions.view")}: ${product.name}`} className="relative flex aspect-[16/9] items-center justify-center bg-slate-50 text-orange-500 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-orange-600">
                          <ProductCardImage key={product.imageUrl} product={product} />
                        </button>
                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-start justify-between gap-3">
                            <p className="min-w-0 break-words text-[11px] font-semibold text-slate-500">{product.category}</p>
                            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${product.active ? "bg-green-50 text-green-600" : "bg-slate-100 text-slate-500"}`}>{product.active ? t("products.status.active") : t("products.status.inactive")}</span>
                          </div>
                          <button type="button" onClick={() => setSelectedProduct(product)} className="mt-2 break-words text-left text-sm font-bold text-slate-900 hover:text-orange-600 focus-visible:outline-orange-600">{product.name}</button>
                          <p className="mt-1 break-all text-[10px] text-slate-400">Código: {product.sku}</p>
                          {product.builderKind && (
                            <Link href={`/produtos?aba=montador&tipo=${product.builderKind}`} className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-black text-orange-700 transition hover:bg-orange-100">
                              <SlidersHorizontal className="size-3" aria-hidden="true" />
                              Montável · {BUILDER_KIND_META[product.builderKind].label} — configurar
                            </Link>
                          )}
                          <p className="mt-4 text-xl font-black tracking-tight text-slate-950">{product.builderKind && product.builderKind !== "PIZZA" ? <><span className="mr-1 align-middle text-[10px] font-bold uppercase tracking-wide text-slate-400">a partir de</span>{formatCurrency(product.price, locale)}</> : formatCurrency(product.price, locale)}</p>
                          <p className={`mt-2 flex items-center gap-1.5 text-xs ${lowStock ? "text-amber-700" : "text-slate-500"}`}>
                            {lowStock && <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" />}
                            {product.trackStock ? `${t("products.stock.available")}: ${availableStock}` : t("products.stock.untracked")}
                          </p>
                          {product.trackStock && product.reservedStock > 0 && <p className="mt-1 text-[10px] text-slate-400">{t("products.stock.reservedShort", { count: product.reservedStock })}</p>}
                          <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                            <Link href={`/produtos?acao=editar&id=${product.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-orange-600"><Pencil aria-hidden="true" className="size-3.5" />{t("products.actions.edit")}</Link>
                            <button type="button" onClick={() => { setActionError(""); setProductToDelete(product); }} aria-label={t("products.deleteAria", { name: product.name })} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-bold text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 aria-hidden="true" className="size-4" />{t("products.deleteDialog.confirm")}</button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
              <div className="overflow-x-auto">
                <table className="mangora-card-table w-full min-w-[880px] border-collapse text-left">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    <tr><th className="px-5 py-3">{t("products.table.product")}</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">{t("products.table.price")}</th><th className="px-4 py-3">Estoque</th><th className="px-4 py-3">Status</th><th className="w-44 px-4 py-3 text-center">{t("products.table.actions")}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleProducts.map((product) => {
                      const availableStock = product.stock - product.reservedStock;
                      const lowStock = product.trackStock && availableStock > 0 && availableStock <= product.minimumStock;
                      return (
                        <tr key={product.id} className="transition hover:bg-slate-50">
                          <td className="px-5 py-3.5"><div className="flex items-center gap-3"><div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-50 to-yellow-50 text-orange-600"><Package className="size-4.5" /></div><div className="min-w-0"><p className="max-w-64 truncate text-xs font-bold text-slate-800">{product.name}</p><p className="mt-1 text-[10px] text-slate-400">Código: {product.sku}</p>{product.builderKind && <Link href={`/produtos?aba=montador&tipo=${product.builderKind}`} className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-black text-orange-700 transition hover:bg-orange-100"><SlidersHorizontal className="size-3" aria-hidden="true" />Montável · {BUILDER_KIND_META[product.builderKind].label}</Link>}</div></div></td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">{product.category}</td>
                          <td className="px-4 py-3.5 text-xs font-bold text-slate-800">{formatCurrency(product.price, locale)}</td>
                          <td className="px-4 py-3.5"><div className="flex items-center gap-2"><span className={`text-xs font-bold ${product.trackStock && availableStock === 0 ? "text-red-600" : lowStock ? "text-amber-600" : "text-slate-800"}`}>{product.trackStock ? `${availableStock}${product.reservedStock ? ` · ${t("products.stock.reservedShort", { count: product.reservedStock })}` : ""}` : t("products.stock.untracked")}</span>{lowStock && <AlertTriangle className="size-3.5 text-amber-500" />}</div></td>
                          <td className="px-4 py-3.5"><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${product.active ? "bg-green-50 text-green-600" : "bg-slate-100 text-slate-500"}`}>{product.active ? t("products.status.active") : t("products.status.inactive")}</span></td>
                          <td className="px-4 py-3.5 text-center">
                            <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setActionsProduct(product)}
                              aria-label={t("products.actionsAria", { name: product.name })}
                              className="flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                            <button type="button" onClick={() => { setActionError(""); setProductToDelete(product); }} aria-label={t("products.deleteAria", { name: product.name })} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-bold text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 aria-hidden="true" className="size-4" />{t("products.deleteDialog.confirm")}</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
              <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-[11px] text-slate-500">Mostrando {visibleProducts.length} de {filteredProducts.length} produto(s)</p>
                <div className="flex items-center gap-2">
                  <button type="button" aria-label={t("products.pagination.previous")} disabled={currentPage === 1} onClick={() => setPage((current) => Math.max(1, current - 1))} className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                  <span className="min-w-20 text-center text-[11px] font-semibold text-slate-600">{t("products.page", { current: currentPage, total: totalPages })}</span>
                  <button type="button" aria-label={t("products.pagination.next")} disabled={currentPage === totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} className="flex size-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="size-4" /></button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex min-h-80 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-600"><Package className="size-5" /></div>
              <h2 className="mt-4 text-sm font-bold text-slate-900">{t("products.empty.title")}</h2>
              <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{products.length === 0 ? t("products.empty.hintFirst") : t("products.empty.hint")}</p>
              {products.length === 0 ? <Link href="/produtos?acao=novo" className="mt-4 inline-flex h-10 items-center rounded-xl bg-orange-600 px-4 text-xs font-bold text-white">{t("products.actions.create")}</Link> : <button type="button" onClick={clearFilters} className="mt-4 h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-orange-600 transition hover:bg-orange-50">{t("products.actions.clearFilters")}</button>}
            </div>
          )}
        </div>
        </>
        )}
      </section>

      {selectedProduct && <ProductDetailsModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />}
      {actionsProduct && (
        <ProductActionsModal
          product={actionsProduct}
          onClose={() => setActionsProduct(null)}
          onView={() => { setActionsProduct(null); setSelectedProduct(actionsProduct); }}
          onDelete={() => { setActionError(""); setActionsProduct(null); setProductToDelete(actionsProduct); }}
        />
      )}
      {productToDelete && <DeleteProductModal product={productToDelete} error={actionError} loading={deleteProduct.isPending} onCancel={() => { setProductToDelete(null); setActionError(""); }} onConfirm={() => void confirmDelete()} />}
    </>
  );
}

function ProductCardImage({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  return product.imageUrl && !failed
    ? <Image src={product.imageUrl} alt="" fill unoptimized sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" onError={() => setFailed(true)} className="object-contain p-3" />
    : <Package aria-hidden="true" className="size-12" />;
}

function ProductActionsModal({ product, onClose, onView, onDelete }: { product: Product; onClose: () => void; onView: () => void; onDelete: () => void }) {
  const t = useT();
  return (
    <div onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">{t("products.table.actionsOf")}</p>
            <h2 className="mt-0.5 truncate text-base font-black text-slate-950">{product.name}</h2>
            <p className="text-[10px] text-slate-400">Código: {product.sku}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("products.actions.close")} className="flex size-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"><X className="size-4" /></button>
        </div>
        <div className="mt-4 space-y-2">
          <button type="button" onClick={onView} className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"><Eye className="size-4 text-slate-500" />{t("products.actions.view")}</button>
          <Link href={`/produtos?acao=editar&id=${product.id}`} onClick={onClose} className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"><Pencil className="size-4 text-slate-500" />{t("products.actions.edit")}</Link>
          <button type="button" onClick={onDelete} className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-red-200 px-3 text-xs font-bold text-red-600 transition hover:bg-red-50"><Trash2 className="size-4" />{t("products.actions.delete")}</button>
        </div>
      </div>
    </div>
  );
}

function ProductDetailsModal({ product, onClose }: { product: Product; onClose: () => void }) {
  const { formatCurrency } = useFormatters();
  const t = useT();
  const { locale } = useI18n();
  return (
    <div onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">{t("products.details.title")}</p><h2 className="mt-1 text-lg font-black text-slate-950">{product.name}</h2></div><button type="button" onClick={onClose} aria-label={t("products.details.close")} className="flex size-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100"><X className="size-4" /></button></div>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          {[["Código interno", product.sku], ["Categoria", product.category], ["Preço", formatCurrency(product.price, locale)], [t("products.stock.physical"), product.trackStock ? `${product.stock} unidade(s)` : t("products.stock.untracked")], [t("products.stock.reserved"), `${product.reservedStock} unidade(s)`], [t("products.stock.available"), `${product.stock - product.reservedStock} unidade(s)`], [t("products.stock.minimum"), `${product.minimumStock} unidade(s)`], [t("products.table.status"), product.active ? "Ativo" : "Inativo"], [t("products.table.barcode"), product.barcode || t("products.details.notInformed")]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><dt className="text-[10px] font-semibold text-slate-400">{label}</dt><dd className="mt-1 break-words text-xs font-bold text-slate-800">{value}</dd></div>)}
        </dl>
        {product.description && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">{product.description}</p>}
        <div className="mt-5 flex justify-end"><Link href={`/produtos?acao=editar&id=${product.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white"><Pencil className="size-3.5" />{t("products.actions.edit")}</Link></div>
      </div>
    </div>
  );
}

function DeleteProductModal({ product, error, loading, onCancel, onConfirm }: { product: Product; error: string; loading: boolean; onCancel: () => void; onConfirm: () => void }) {
  const t = useT();
  return (
    <ModalDialog title={t("products.deleteDialog.title")} onClose={onCancel} busy={loading}>
        <div className="flex size-10 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 className="size-4.5" /></div>
        <p className="break-words text-sm font-bold text-slate-800">{product.name}</p>
        <p className="text-xs leading-5 text-slate-500">{t("products.deleteDialog.warning")}</p>
        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={loading} onClick={onCancel} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60">{t("products.actions.cancel")}</button><button type="button" disabled={loading} onClick={onConfirm} className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60">{loading && <LoaderCircle className="size-3.5 animate-spin" />}{loading ? t("products.deleteDialog.deleting") : t("products.deleteDialog.confirm")}</button></div>
    </ModalDialog>
  );
}
