"use client";
import Link from "next/link";
import { useT } from "@/i18n/provider";
import { FormEvent, useState } from "react";
import { ArrowLeft, Building2, ChevronDown, LoaderCircle, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSaveSupplier, useSupplierForm } from "@/features/suppliers/hooks/useSuppliers";

export default function SupplierForm({ supplierId }: { supplierId?: string }) {
  const t = useT();
  const router = useRouter();
  const editing = Boolean(supplierId);
  const { data: supplier = null, isLoading: loading } = useSupplierForm(supplierId ?? null);
  const saveSupplier = useSaveSupplier();
  const saving = saveSupplier.isPending;
  const [error, setError] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const optional = (name: string) => String(data.get(name) ?? "").trim();
    const payload = {
      legalName: optional("legalName"),
      tradeName: optional("tradeName"),
      document: optional("document"),
      contactName: optional("contactName"),
      email: optional("email"),
      phone: optional("phone"),
      active: data.get("active") === "on",
      postalCode: optional("postalCode"),
      street: optional("street"),
      number: optional("number"),
      district: optional("district"),
      city: optional("city"),
      state: optional("state"),
      notes: optional("notes"),
    };
    try {
      setError("");
      await saveSupplier.mutateAsync({ id: editing ? supplierId : null, payload });
      router.push(`/fornecedores?toast=${encodeURIComponent(editing ? t("suppliers.form.toasts.updated") : t("suppliers.form.toasts.created"))}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("suppliers.form.errors.saveFailed"));
    }
  }

  if (loading) return <div className="flex min-h-72 items-center justify-center"><LoaderCircle className="size-5 animate-spin text-orange-600" /></div>;
  if (editing && !supplier) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-xs text-red-700">{error || t("suppliers.details.notFound")}</div>;

  return (
    <section className="mx-auto max-w-5xl">
      <div className="flex items-start gap-3">
        <Link href="/fornecedores" aria-label={t("suppliers.form.back")} className="flex size-10 items-center justify-center rounded-xl border bg-white"><ArrowLeft className="size-4" /></Link>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">Suprimentos</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">{editing ? "Editar fornecedor" : "Novo fornecedor"}</h1>
          <p className="mt-1 text-xs text-slate-500">{t("suppliers.form.subtitleNew")}</p>
        </div>
      </div>

      <form key={supplier?.id ?? "new"} onSubmit={submit} className="mt-5 space-y-4">
        {/* Essencial: nome e telefone. O resto vive na sanfona abaixo. */}
        <Card title="Identificação" icon={Building2}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("suppliers.form.fields.legalName")} name="legalName" required defaultValue={supplier?.legalName} />
            <Field label={t("suppliers.form.fields.phone")} name="phone" type="tel" defaultValue={supplier?.phone} />
          </div>
        </Card>

        {/* Raro recolhido; campos montados no <details> para o FormData
            ler mesmo fechado. E-mail sem type=email para a validação
            nativa não travar escondida dentro da sanfona fechada. */}
        <details
          open={moreOpen}
          onToggle={(event) => setMoreOpen(event.currentTarget.open)}
          className="group rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-sm font-bold text-slate-950">{t("forms.details.moreDetails")}</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">{t("forms.details.moreDetailsHint")}</span>
            </span>
            <ChevronDown className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
          </summary>
          <div className="space-y-5 border-t border-slate-100 p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("suppliers.form.fields.tradeName")} name="tradeName" defaultValue={supplier?.tradeName} />
              <Field label={t("suppliers.form.fields.document")} name="document" defaultValue={supplier?.document} />
              <Field label={t("suppliers.form.fields.contactName")} name="contactName" defaultValue={supplier?.contactName} />
              <Field label={t("suppliers.form.fields.email")} name="email" type="text" inputMode="email" defaultValue={supplier?.email} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" name="active" defaultChecked={supplier?.active ?? true} className="size-4 accent-orange-600" />
              Fornecedor ativo
            </label>
            <div>
              <h3 className="mb-3 text-sm font-bold">Endereço</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field label={t("suppliers.form.fields.zip")} name="postalCode" defaultValue={supplier?.postalCode} />
                <Field label={t("suppliers.form.fields.street")} name="street" defaultValue={supplier?.street} className="lg:col-span-2" />
                <Field label={t("suppliers.form.fields.number")} name="number" defaultValue={supplier?.number} />
                <Field label={t("suppliers.form.fields.district")} name="district" defaultValue={supplier?.district} />
                <Field label={t("suppliers.form.fields.city")} name="city" defaultValue={supplier?.city} className="lg:col-span-2" />
                <Field label={t("suppliers.form.fields.state")} name="state" maxLength={2} defaultValue={supplier?.state} />
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-sm font-bold">Observações</h3>
              <textarea name="notes" rows={3} maxLength={2000} defaultValue={supplier?.notes ?? ""} className={textareaClass} />
            </div>
          </div>
        </details>

        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}
        <div className="flex justify-end">
          <button disabled={saving} className="flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-5 text-sm font-bold text-white disabled:opacity-60">
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
            Salvar fornecedor
          </button>
        </div>
      </form>
    </section>
  );
}

function Card({ title, icon: Icon, children }: { title: string; icon?: typeof Building2; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">{Icon && <Icon className="size-4 text-orange-600" />}<h2 className="text-sm font-bold">{title}</h2></div>{children}</div>;
}
function Field({ label, name, type = "text", inputMode, required, defaultValue, className = "", maxLength }: { label: string; name: string; type?: string; inputMode?: "email" | "tel" | "numeric"; required?: boolean; defaultValue?: string | null; className?: string; maxLength?: number }) {
  return <label className={className}><span className="mb-1.5 block text-xs font-bold text-slate-700">{label}</span><input name={name} type={type} inputMode={inputMode} required={required} maxLength={maxLength} defaultValue={defaultValue ?? ""} className={inputClass} /></label>;
}
const inputClass = "h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const textareaClass = "w-full resize-y rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
