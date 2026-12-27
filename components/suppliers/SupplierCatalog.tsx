"use client";
import Link from "next/link";
import { useT } from "@/i18n/provider";
import { useMemo, useState } from "react";
import { AlertTriangle, Building2, LoaderCircle, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
import { useDeleteSupplier, useSuppliers } from "@/features/suppliers/hooks/useSuppliers";
import { FilterBar, FilterChips, PageHeader, StatStrip, filterInputClassName, primaryActionClassName } from "@/components/shared/PageLayout";

export default function SupplierCatalog() {
  const t = useT();
  const { data: suppliers = [], isLoading: loading, error } = useSuppliers();
  const deleteSupplier = useDeleteSupplier();
  const [actionError, setActionError] = useState(""); const [search, setSearch] = useState(""); const [status, setStatus] = useState("all"); const [removing, setRemoving] = useState<string | null>(null);
  const errorMessage = actionError || (error instanceof Error ? error.message : "");
  const visible = useMemo(() => { const query = search.trim().toLocaleLowerCase("pt-BR"); return suppliers.filter((supplier) => (!query || `${supplier.legalName} ${supplier.tradeName} ${supplier.document} ${supplier.email}`.toLocaleLowerCase("pt-BR").includes(query)) && (status === "all" || (status === "active" ? supplier.active : !supplier.active))); }, [search, status, suppliers]);
  async function remove(id: string) { if (!confirm(t("suppliers.deleteDialog.title"))) return; try { setRemoving(id); setActionError(""); await deleteSupplier.mutateAsync({ id }); } catch (cause) { setActionError(cause instanceof Error ? cause.message : t("suppliers.deleteFailed")); } finally { setRemoving(null); } }
  return (
    <section>
      <PageHeader eyebrow={t("suppliers.eyebrow")} title={t("suppliers.title")} subtitle={t("suppliers.subtitle")}>
        <Link href="/fornecedores?acao=novo" className={primaryActionClassName}>
          <Plus className="size-4" />
          {t("suppliers.actions.create")}
        </Link>
      </PageHeader>
      <StatStrip
        items={[
          { icon: Truck, label: "Fornecedores", value: String(suppliers.length), onClick: () => setStatus("all"), active: status === "all" },
          { icon: Building2, label: t("suppliers.filters.active"), value: String(suppliers.filter((item) => item.active).length), iconClassName: "bg-green-50 text-green-600", onClick: () => setStatus(status === "active" ? "all" : "active"), active: status === "active" },
          { icon: AlertTriangle, label: t("suppliers.filters.inactive"), value: String(suppliers.filter((item) => !item.active).length), iconClassName: "bg-amber-50 text-amber-600", onClick: () => setStatus(status === "inactive" ? "all" : "inactive"), active: status === "inactive" },
        ]}
      />
{errorMessage && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{errorMessage}</div>}<div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <FilterBar>
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <span className="sr-only">{t("suppliers.search.label")}</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("suppliers.search.placeholder")} className={filterInputClassName} />
          </label>
          <FilterChips
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: t("suppliers.filters.all"), count: suppliers.length },
              { value: "active", label: t("suppliers.filters.active") },
              { value: "inactive", label: t("suppliers.filters.inactive") },
            ]}
          />
          <span className="ml-auto text-[11px] font-semibold text-slate-400">{visible.length} fornecedor(es)</span>
        </FilterBar>
        {loading ? <div className="flex min-h-72 items-center justify-center text-xs text-slate-500"><LoaderCircle className="mr-2 size-5 animate-spin text-orange-600" />{t("suppliers.loading")}</div> : visible.length ? <div className="overflow-x-auto"><table className="mangora-card-table w-full min-w-[680px] text-left"><thead className="border-b bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3">{t("suppliers.table.supplier")}</th><th className="px-4 py-3">{t("suppliers.table.document")}</th><th className="px-4 py-3">{t("suppliers.table.contact")}</th><th className="px-4 py-3">Localização</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">{t("suppliers.table.actions")}</th></tr></thead><tbody className="divide-y divide-slate-100">{visible.map((supplier) => <tr key={supplier.id} className="hover:bg-slate-50"><td className="px-5 py-3.5"><p className="text-xs font-bold text-slate-800">{supplier.tradeName || supplier.legalName}</p>{supplier.tradeName && <p className="mt-1 text-[9px] text-slate-400">{supplier.legalName}</p>}</td><td className="px-4 py-3.5 text-xs text-slate-500">{supplier.document || t("suppliers.details.notInformed")}</td><td className="px-4 py-3.5"><p className="text-xs text-slate-600">{supplier.contactName || supplier.email || t("suppliers.details.notInformed")}</p><p className="mt-1 text-[9px] text-slate-400">{supplier.phone}</p></td><td className="px-4 py-3.5 text-xs text-slate-500">{[supplier.city, supplier.state].filter(Boolean).join(" - ") || t("suppliers.details.notInformedF")}</td><td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${supplier.active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>{supplier.active ? "Ativo" : "Inativo"}</span></td><td className="px-5 py-3.5"><div className="flex justify-end gap-1"><Link href={`/fornecedores?acao=editar&id=${supplier.id}`} aria-label={`Editar ${supplier.legalName}`} className="flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-orange-50 hover:text-orange-600"><Pencil className="size-3.5" /></Link><button type="button" disabled={removing === supplier.id} onClick={() => void remove(supplier.id)} aria-label={`Excluir ${supplier.legalName}`} className="flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 className="size-3.5" /></button></div></td></tr>)}</tbody></table></div> : <div className="flex min-h-72 flex-col items-center justify-center text-center"><Truck className="size-7 text-slate-300" /><p className="mt-3 text-sm font-bold">{t("suppliers.empty.title")}</p></div>}</div>
    </section>
  );
}
