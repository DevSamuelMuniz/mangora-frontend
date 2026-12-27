"use client";

import { useT } from "@/i18n/provider";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { ArrowLeft, Clock3, ImageIcon, LoaderCircle, Save, Trash2, Upload, Wrench } from "lucide-react";
import { useSaveService, useServiceForm } from "@/features/services/hooks/useServices";
import {
  PRODUCT_IMAGE_ACCEPT,
  uploadProductImage,
  validateProductImageFile,
} from "@/features/products/product-image";

export default function ServiceForm({ serviceId }: { serviceId?: string }) {
  const t = useT();
  const router = useRouter();
  const editing = Boolean(serviceId);
  const { data: formData, isLoading: loading } = useServiceForm(serviceId ?? null);
  const saveService = useSaveService();
  const saving = saveService.isPending;
  const categories = formData?.categories ?? [];
  const service = formData?.service ?? null;
  const [error, setError] = useState("");
  // Foto do serviço: mesmo upload/limites da foto de produto (JPEG/PNG/WebP/GIF, até 2 MB).
  const [imageUrl, setImageUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [syncedServiceId, setSyncedServiceId] = useState<string | null>(null);
  if (service && syncedServiceId !== service.id) {
    setSyncedServiceId(service.id);
    setImageUrl(service.imageUrl ?? "");
    setImageError("");
  }

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const validation = validateProductImageFile(file);
    if (validation) {
      setImageError(t(`services.form.image.errors.${validation}`));
      return;
    }
    setImageError("");
    setUploadingImage(true);
    try {
      setImageUrl(await uploadProductImage(file));
    } catch (requestError) {
      setImageError(
        requestError instanceof Error && requestError.message
          ? requestError.message
          : t("services.form.image.errors.uploadFailed"),
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const categoryId = String(data.get("categoryId") ?? "");
    const category = categories.find((item) => item.id === categoryId);
    if (!category) return setError(t("services.form.fields.descriptionHint"));
    const optional = (name: string) => String(data.get(name) ?? "").trim() || null;
    const duration = Number(data.get("durationMinutes"));
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      code: String(data.get("code") ?? "").trim().toUpperCase(),
      categoryId,
      category: category.name,
      description: optional("description"),
      price: Number(data.get("price")),
      durationMinutes: Number.isInteger(duration) && duration > 0 ? duration : null,
      active: data.get("active") === "on",
      imageUrl: imageUrl.trim() || null,
    };
    try {
      setError("");
      await saveService.mutateAsync({ id: editing ? serviceId : null, payload });
      router.push(`/servicos?toast=${encodeURIComponent(editing ? t("services.form.updated") : t("services.form.created"))}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("services.form.errors.save"));
    }
  }

  if (loading) return <div className="flex min-h-72 items-center justify-center"><LoaderCircle className="size-5 animate-spin text-orange-600" /></div>;
  if (editing && !service) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-xs text-red-700">{error || t("services.form.notFound")}</div>;

  return (
    <section className="mx-auto max-w-5xl">
      <div className="flex items-start gap-3">
        <Link href="/servicos" aria-label={t("services.form.back")} className="flex size-10 items-center justify-center rounded-xl border bg-white"><ArrowLeft className="size-4" /></Link>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600">{t("services.form.eyebrow")}</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">{editing ? t("services.form.titleEdit") : t("services.form.titleNew")}</h1>
          <p className="mt-1 text-xs text-slate-500">{t("services.form.subtitle")}</p>
        </div>
      </div>
      <form key={service?.id ?? "new"} onSubmit={submit} className="mt-5 space-y-4">
        <Card title={t("services.form.mainSection")} icon={Wrench}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("services.form.fields.name")} name="name" required defaultValue={service?.name} />
            <Field label={t("services.form.fields.code")} name="code" required defaultValue={service?.code} />
            <label>
              <span className={labelClass}>Categoria</span>
              <select name="categoryId" required defaultValue={service?.categoryId ?? ""} className={inputClass}>
                <option value="" disabled>{t("services.form.fields.categoryPlaceholder")}</option>
                {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>
              <span className={labelClass}>Preço</span>
              <input name="price" type="number" required min="0.01" step="0.01" defaultValue={service?.price} className={inputClass} />
            </label>
          </div>
          {!categories.length && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">{t("services.form.categoryRequired")} <Link href="/categorias" className="font-bold underline">{t("services.form.manageCategories")}</Link></p>}
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title={t("services.form.executionSection")} icon={Clock3}>
            <Field label={t("services.form.fields.duration")} name="durationMinutes" type="number" min={1} max={1440} defaultValue={service?.durationMinutes?.toString()} />
            <label className="mt-4 flex items-center gap-2 text-xs font-bold">
              <input type="checkbox" name="active" defaultChecked={service?.active ?? true} className="size-4 accent-orange-600" />
              {t("services.form.fields.active")}
            </label>
          </Card>
          <Card title={t("services.form.imageSection")} icon={ImageIcon}>
            {imageUrl.trim() && (
              // eslint-disable-next-line @next/next/no-img-element -- URL externa enviada pelo usuário, sem otimização do Next.
              <img key={imageUrl} src={imageUrl} alt={t("services.form.image.previewAlt")} className="mb-4 h-36 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain" />
            )}
            <input ref={imageInputRef} type="file" accept={PRODUCT_IMAGE_ACCEPT} onChange={handleImageFile} className="sr-only" aria-label={t("services.form.image.upload")} />
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={uploadingImage} onClick={() => imageInputRef.current?.click()} className="flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60">
                {uploadingImage ? <LoaderCircle className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                {uploadingImage ? t("services.form.image.uploading") : imageUrl.trim() ? t("services.form.image.change") : t("services.form.image.upload")}
              </button>
              {imageUrl.trim() && (
                <button type="button" disabled={uploadingImage} onClick={() => { setImageUrl(""); setImageError(""); }} className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60">
                  <Trash2 className="size-3.5" />
                  {t("services.form.image.remove")}
                </button>
              )}
            </div>
            {imageError && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{imageError}</p>}
            <label className="mt-4 block">
              <span className={labelClass}>{t("services.form.image.urlLabel")}</span>
              <input name="imageUrl" type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} className={inputClass} />
            </label>
          </Card>
        </div>
        <Card title={t("services.form.fields.description")}>
          <textarea name="description" rows={3} maxLength={2000} defaultValue={service?.description ?? ""} className="w-full rounded-xl border p-3 text-sm" />
        </Card>
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</div>}
        <div className="flex justify-end">
          <button disabled={saving || uploadingImage || !categories.length} className="flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-5 text-sm font-bold text-white disabled:opacity-60">
            {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
            {t("services.form.save")}
          </button>
        </div>
      </form>
    </section>
  );
}

function Card({ title, icon: Icon, children }: { title: string; icon?: typeof Wrench; children: React.ReactNode }) {
  return <div className="rounded-2xl border bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2 border-b pb-3">{Icon && <Icon className="size-4 text-orange-600" />}<h2 className="text-sm font-bold">{title}</h2></div>{children}</div>;
}
function Field({ label, name, type = "text", required, defaultValue, min, max }: { label: string; name: string; type?: string; required?: boolean; defaultValue?: string | null; min?: number; max?: number }) {
  return <label><span className={labelClass}>{label}</span><input name={name} type={type} required={required} min={min} max={max} defaultValue={defaultValue ?? ""} className={inputClass} /></label>;
}
const inputClass = "h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const labelClass = "mb-1.5 block text-xs font-bold text-slate-700";
