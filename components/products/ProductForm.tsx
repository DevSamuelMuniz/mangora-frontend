"use client";

import Link from "next/link";
import { useT } from "@/i18n/provider";
import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ImageIcon,
  LoaderCircle,
  PackagePlus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

import type { ProductInput } from "@/types/product";
import { useProductForm, useSaveProduct } from "@/features/products/hooks/useProducts";
import {
  PRODUCT_IMAGE_ACCEPT,
  uploadProductImage,
  validateProductImageFile,
} from "@/features/products/product-image";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import { BUILDER_KINDS, BUILDER_KIND_META } from "@/lib/item-builder";
import type { BuilderKind } from "@/types/item-builder";
import RegistrationAssistant from "@/components/registration-assistant/RegistrationAssistant";
import { fillUncontrolledForm, formatMoneyForInput } from "@/lib/registration-assistant";
import { parseMoneyInput } from "@/lib/order-fulfillment";

/**
 * Código interno gerado quando o dono deixa vazio: o backend exige um
 * código (não gera sozinho), então geramos aqui a partir do nome com
 * sufixo aleatório para não colidir com outro produto.
 */
function generateInternalCode(name: string) {
  const base =
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 12) || "ITEM";
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${base}-${suffix}`;
}

export default function ProductForm({ productId }: { productId?: string }) {
  const t = useT();
  const router = useRouter();
  const editing = Boolean(productId);
  const { data: formData, isLoading: loadingProduct, error: loadError } = useProductForm(productId ?? null);
  const saveProduct = useSaveProduct();
  const { data: company } = useCompanySettings();
  const segment = normalizeSegment(company?.presetSegment ?? company?.segment);
  const pizzaBuilderEnabled =
    segment === "RESTAURANT" && resolveModules(segment, company?.modules).has("pizzaBuilder");
  const loading = saveProduct.isPending;
  const categories = formData?.categories ?? [];
  const product = formData?.product ?? null;
  const [error, setError] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Ao carregar/trocar o produto em edição, a foto atual vira o ponto de
  // partida (ajuste de estado durante a renderização, padrão do React).
  const [syncedProductId, setSyncedProductId] = useState<string | null>(null);
  if (product && syncedProductId !== product.id) {
    setSyncedProductId(product.id);
    setImageUrl(product.imageUrl ?? "");
    setImageError("");
  }

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Permite escolher o mesmo arquivo de novo após erro/remoção.
    event.target.value = "";
    if (!file) return;

    const validation = validateProductImageFile(file);
    if (validation) {
      setImageError(t(`products.form.image.errors.${validation}`));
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
          : t("products.form.image.errors.uploadFailed"),
      );
    } finally {
      setUploadingImage(false);
    }
  }

  const errorMessage = error || (loadError instanceof Error ? loadError.message : "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const typedSku = String(formData.get("sku") ?? "").trim().toUpperCase();
    // Vazio: na edição mantém o código atual; no cadastro, gera um.
    const sku = typedSku || product?.sku || generateInternalCode(name);
    const categoryId = String(formData.get("categoryId") ?? "");
    const category = categories.find((item) => item.id === categoryId)?.name ?? "";
    // Campo de texto decimal exibe vírgula pt-BR (54,90); o valor
    // numérico enviado continua 54.9.
    const price = parseMoneyInput(String(formData.get("price") ?? ""));
    const stock = productId ? (product?.stock ?? 0) : Number(formData.get("stock"));
    const minimumStock = Number(formData.get("minimumStock"));

    if (name.length < 2) {
      setError(t("products.form.errors.name"));
      return;
    }
    if (typedSku && typedSku.length < 2) {
      // Campo recolhido com erro: abre a sanfona para o dono ver e corrigir.
      setMoreOpen(true);
      setError(t("forms.details.internalCodeTooShort"));
      return;
    }
    if (!category) {
      setError(t("products.form.errors.category"));
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError(t("products.form.errors.price"));
      return;
    }
    if ((!productId && (!Number.isInteger(stock) || stock < 0)) || !Number.isInteger(minimumStock) || minimumStock < 0) {
      setMoreOpen(true);
      setError(t("products.form.errors.stock"));
      return;
    }
    if (imageUrl.trim() && !/^https?:\/\//i.test(imageUrl.trim())) {
      setMoreOpen(true);
      setError(t("products.form.errors.imageUrl"));
      return;
    }

    const optional = (field: string) => String(formData.get(field) ?? "").trim() || null;
    const payload: ProductInput = {
      name,
      sku,
      category,
      categoryId,
      price,
      minimumStock,
      // Preserva o controle de estoque existente: editar não religa
      // controle de item que não controla (serviço/montada).
      trackStock: product?.trackStock ?? true,
      active: formData.get("status") === "active",
      sellableInPos: formData.get("sellableInPos") === "on",
      ...(pizzaBuilderEnabled && {
        builderKind: (BUILDER_KINDS as string[]).includes(String(formData.get("builderKind")))
          ? (String(formData.get("builderKind")) as BuilderKind)
          : null,
      }),
      barcode: optional("barcode"),
      ...(parseMoneyInput(String(formData.get("unitCost") ?? "")) > 0
        ? { unitCost: parseMoneyInput(String(formData.get("unitCost") ?? "")) }
        : {}),
      description: optional("description"),
      imageUrl: imageUrl.trim() || null,
      ...(!productId && { stock }),
    };

    try {
      await saveProduct.mutateAsync({ id: productId ?? null, payload });
      router.push(`/produtos?toast=${encodeURIComponent(editing ? t("products.form.toasts.updated") : t("products.form.toasts.created"))}`);
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("products.form.errors.saveFailed"));
    }
  }

  if (loadingProduct) {
    return (
      <div className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <LoaderCircle className="size-6 animate-spin text-orange-600" />
        <span className="ml-2 text-sm font-semibold text-slate-500">{t("products.form.loading")}</span>
      </div>
    );
  }

  if (editing && !product) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-bold text-red-700">{error || t("products.notFound")}</p>
        <Link href="/produtos" className="mt-4 inline-flex h-10 items-center rounded-xl bg-white px-4 text-xs font-bold text-orange-600 shadow-sm">
          {t("products.form.back")}
        </Link>
      </div>
    );
  }

  return (
    <section className="mx-auto max-w-5xl">
      <div className="flex items-start gap-3">
        <Link href="/produtos" aria-label={t("products.form.back")} className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-orange-600">
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">{t("products.catalogEyebrow")}</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {editing ? t("products.form.titleEdit") : t("products.form.titleNew")}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {editing ? t("products.form.subtitleEdit") : t("products.form.subtitleNew")}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <RegistrationAssistant
          kind="product"
          categories={categories.map((category) => category.name)}
          onApply={(fields) => {
            if (!formRef.current) return Object.keys(fields);
            const notApplied = fillUncontrolledForm(formRef.current, fields, {
              name: "name", price: "price", category: "categoryId", stock: "stock",
              minimumStock: "minimumStock", barcode: "barcode",
              description: "description", unitCost: "unitCost",
            });
            if (fields.stock !== undefined || fields.unitCost !== undefined) setMoreOpen(true);
            return notApplied;
          }}
        />
      </div>

      <form ref={formRef} key={product?.id ?? "new"} onSubmit={handleSubmit} className="mt-5 space-y-4">
        {/* Essencial: o que o dono preenche sempre. */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex size-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><PackagePlus className="size-4" /></div>
            <div>
              <h2 className="text-sm font-bold text-slate-950">{t("products.form.sections.main")}</h2>
              <p className="mt-0.5 text-[10px] text-slate-400">{t("products.form.sections.mainHint")}</p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label={t("products.form.fields.name")} id="name" className="sm:col-span-2">
              <input id="name" name="name" type="text" required minLength={2} maxLength={160} defaultValue={product?.name} placeholder={t("products.form.fields.namePlaceholder")} className={inputClassName} />
            </Field>
            <Field label={t("products.form.fields.category")} id="categoryId">
              <select id="categoryId" name="categoryId" required defaultValue={product?.categoryId ?? ""} className={inputClassName}>
                <option value="" disabled>{t("products.form.fields.categoryPlaceholder")}</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </Field>
            <Field label={t("products.form.fields.price")} id="price">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">R$</span>
                <input id="price" name="price" type="text" inputMode="decimal" required defaultValue={product ? formatMoneyForInput(product.price) : undefined} placeholder={t("products.form.fields.pricePlaceholder")} className={`${inputClassName} pl-10`} />
              </div>
            </Field>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2"><ImageIcon className="size-4 text-yellow-600" /><h3 className="text-sm font-bold text-slate-950">{t("products.form.sections.image")}</h3></div>
            <p className="mt-1 text-[10px] text-slate-400">{t("products.imageHint")}</p>
            {imageUrl.trim() && (
              // eslint-disable-next-line @next/next/no-img-element -- URL externa enviada pelo usuário, sem otimização do Next.
              <img
                key={imageUrl}
                src={imageUrl}
                alt={t("products.form.image.previewAlt")}
                className="mt-4 h-36 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain"
              />
            )}
            <input
              ref={imageInputRef}
              type="file"
              accept={PRODUCT_IMAGE_ACCEPT}
              onChange={handleImageFile}
              className="sr-only"
              aria-label={t("products.form.image.upload")}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => imageInputRef.current?.click()}
                className="flex h-10 items-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {uploadingImage ? <LoaderCircle className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                {uploadingImage
                  ? t("products.form.image.uploading")
                  : imageUrl.trim()
                    ? t("products.form.image.change")
                    : t("products.form.image.upload")}
              </button>
              {imageUrl.trim() && (
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => { setImageUrl(""); setImageError(""); }}
                  className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Trash2 className="size-3.5" />
                  {t("products.form.image.remove")}
                </button>
              )}
            </div>
            {imageError && (
              <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">{imageError}</p>
            )}
          </div>
        </div>

        {/* Raro: recolhido, mas tudo continua editável e salvando igual.
            Os campos ficam montados dentro do <details> (FormData os lê
            mesmo fechado) e sem `required` nativo — a validação é do
            submit, que abre a sanfona quando o erro está aqui dentro. */}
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
              <Field label={t("forms.details.internalCode")} id="sku">
                <input id="sku" name="sku" type="text" maxLength={64} defaultValue={product?.sku} placeholder={t("forms.details.internalCodePlaceholder")} className={inputClassName} />
                <p className="mt-1 text-[11px] text-slate-500">{t("forms.details.internalCodeHint")}</p>
              </Field>
              <Field label={t("registrationAssistant.fields.unitCost")} id="unitCost">
                <input id="unitCost" name="unitCost" type="text" inputMode="decimal" defaultValue={product?.unitCost != null ? formatMoneyForInput(product.unitCost) : ""} placeholder="0,00" className={inputClassName} />
              </Field>
              <Field label={t("products.form.fields.barcode")} id="barcode">
                <input id="barcode" name="barcode" type="text" maxLength={64} defaultValue={product?.barcode ?? ""} placeholder={t("products.form.fields.barcodePlaceholder")} className={inputClassName} />
              </Field>
              <Field label={t("products.form.fields.status")} id="status">
                <select id="status" name="status" defaultValue={product?.active === false ? "inactive" : "active"} className={inputClassName}>
                  <option value="active">{t("products.form.fields.active")}</option>
                  <option value="inactive">{t("products.form.fields.inactive")}</option>
                </select>
              </Field>
              <Field label={t("products.form.image.urlLabel")} id="imageUrl">
                <input id="imageUrl" name="imageUrl" type="text" inputMode="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder={t("products.form.fields.imagePlaceholder")} className={inputClassName} />
              </Field>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-950">{t("products.form.sections.stock")}</h3>
              <p className="mt-0.5 text-[10px] text-slate-400">{t("products.form.sections.stockHint")}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {editing ? (
                  <div>
                    <p className="mb-1.5 text-xs font-bold text-slate-700">{t("products.form.fields.stockCurrent")}</p>
                    <div className="flex h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5">
                      <span className="text-sm font-black text-slate-800">{product?.stock ?? 0} un.</span>
                      <Link href={`/estoque?acao=movimentar&productId=${product?.id ?? ""}`} className="text-[10px] font-bold text-orange-600">{t("products.form.actions.moveStock")}</Link>
                    </div>
                  </div>
                ) : (
                  <Field label={t("products.form.fields.stockInitial")} id="stock">
                    <input id="stock" name="stock" type="number" min="0" step="1" defaultValue="0" className={inputClassName} />
                  </Field>
                )}
                <Field label={t("products.form.fields.minimumStock")} id="minimumStock">
                  <input id="minimumStock" name="minimumStock" type="number" min="0" step="1" defaultValue={product?.minimumStock ?? 0} className={inputClassName} />
                </Field>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-bold text-slate-950">Vendável no PDV</span>
                <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                  Desligue para insumo de uso interno (mussarela, caixa de pizza, embalagem): ele continua no estoque, mas some da grade do caixa e não pode ser vendido por engano.
                </span>
              </span>
              <span className="relative shrink-0">
                <input type="checkbox" name="sellableInPos" defaultChecked={product?.sellableInPos ?? true} className="peer sr-only" />
                <span className="block h-7 w-12 rounded-full bg-slate-200 peer-checked:bg-orange-600" />
                <span className="absolute left-1 top-1 size-5 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" />
              </span>
            </label>

            {pizzaBuilderEnabled && (
              <div>
                <label htmlFor="builderKind" className="block text-sm font-bold text-slate-950">
                  Montador no PDV
                </label>
                <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                  Se este item é montado na hora, escolha o tipo: no caixa, tocar nele abre o
                  montador em vez de entrar direto. Pizza cobra pelo cardápio do montador
                  (tamanho/sabor/borda); hambúrguer, sushi, almoço e genérico cobram o preço
                  base acima mais os acréscimos das opções. Item montado não baixa estoque.
                  Configure os grupos em Cardápio → Montador.
                </p>
                <select
                  id="builderKind"
                  name="builderKind"
                  defaultValue={product?.builderKind ?? ""}
                  className="mt-3 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-950 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                >
                  <option value="">Sem montador — entra direto no caixa</option>
                  {BUILDER_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {BUILDER_KIND_META[kind].label} — {BUILDER_KIND_META[kind].hint}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Field label={t("products.form.fields.description")} id="description">
              <textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={product?.description ?? ""} placeholder={t("products.form.fields.descriptionPlaceholder")} className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100" />
            </Field>
          </div>
        </details>

        {!categories.length && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700">{t("products.form.categoryRequired")} <Link href="/categorias" className="font-bold underline">{t("products.form.actions.manageCategories")}</Link></div>}
        {errorMessage && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">{errorMessage}</div>}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link href="/produtos" className="flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-600 transition hover:bg-slate-50">{t("products.form.actions.cancel")}</Link>
          <button type="submit" disabled={loading || uploadingImage || !categories.length} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-5 text-sm font-bold text-white shadow-lg shadow-orange-200 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0">
            {loading ? <><LoaderCircle className="size-4 animate-spin" />{t("products.form.actions.saving")}</> : <><Save className="size-4" />{editing ? t("products.form.actions.saveChanges") : t("products.form.actions.save")}</>}
          </button>
        </div>
      </form>
    </section>
  );
}

const inputClassName = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-400 focus:ring-4 focus:ring-orange-100";

function Field({ label, id, children, className = "" }: { label: string; id: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold text-slate-700">{label}</label>
      {children}
    </div>
  );
}
