"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Settings2,
  Copy,
  ExternalLink,
  Link2,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
} from "lucide-react";

import { useWorkspaceDraftGuard } from "@/lib/hooks/useWorkspaceDraftGuard";
import WorkspaceLink from "@/components/dashboard/WorkspaceLink";
import PublicOrderShareLink from "./PublicOrderShareLink";
import { salesChannelHref } from "@/lib/workspaces";
import { useT } from "@/i18n/provider";
import { brand } from "@/lib/brand";
import {
  useCompanySettings,
  useSaveCompanySettings,
} from "@/features/settings/hooks/useSettings";
import {
  isValidPublicSlug,
  normalizePublicOrderConfigOptions,
  publicOrderUrl,
  slugifyPublicOrder,
} from "@/lib/public-order";
import { useToast } from "@/components/ui/toast";
import PublicOrderBuilderSettings from "./PublicOrderBuilderSettings";
import PlanFeatureLock from "@/components/subscription/PlanFeatureLock";
import { isStartTrial, resolvePlanFeatures } from "@/lib/plan-features";
import { normalizePublicQuestions, questionConfigurationValid, questionConditionsValid } from "@/lib/public-order-questions";
import type {
  PublicOrderAddon,
  PublicOrderConfig,
  PublicOrderConfigItemOption,
  PublicOrderQuestion,
} from "@/types/public-order";

/**
 * Configuração do link público pelo dono (Configurações > Link público):
 * ligar/desligar, slug editável, copiar link, boas-vindas, sinal %,
 * capacidade, adicionais e opções/sabores editáveis, texto do desvio
 * personalizado, WhatsApp da loja e saudação pronta para o WhatsApp
 * Business. Catálogo/fotos vêm dos produtos/serviços — nada fixo.
 */

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-semibold text-slate-900 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100";
const labelClass = "block text-sm font-bold text-slate-700";

type Draft = {
  enabled: boolean;
  slug: string;
  welcomeMessage: string;
  depositPercent: string;
  personalizedRedirectText: string;
  addons: PublicOrderAddon[];
  itemOptions: PublicOrderConfigItemOption[];
  visibleItemIds: string[] | null;
  questions: PublicOrderQuestion[];
  cakeDetailItemIds: string[] | null;
  scheduleMode: NonNullable<PublicOrderConfig["scheduleMode"]>;
  fulfillmentOptions: NonNullable<PublicOrderConfig["fulfillmentOptions"]> | null;
};

function draftFrom(
  slug: string,
  config: PublicOrderConfig | null | undefined,
): Draft {
  return {
    enabled: Boolean(config?.enabled),
    slug: slug ?? "",
    welcomeMessage: config?.welcomeMessage ?? "",
    depositPercent:
      config?.depositPercent == null ? "" : String(config.depositPercent),
    personalizedRedirectText: config?.personalizedRedirectText ?? "",
    ...normalizePublicOrderConfigOptions(config),
    visibleItemIds: Array.isArray(config?.visibleItemIds) ? [...config.visibleItemIds] : null,
    questions: normalizePublicQuestions(config?.questions),
    cakeDetailItemIds: Array.isArray(config?.cakeDetailItemIds)?[...config.cakeDetailItemIds]:null,
    scheduleMode: config?.scheduleMode ?? "AUTO",
    fulfillmentOptions: config?.fulfillmentOptions?.length?[...config.fulfillmentOptions]:null,
  };
}

export default function PublicOrderSettings() {
  const t = useT();
  const { data: company } = useCompanySettings();
  const [settingsOpen,setSettingsOpen]=useState(false);
  if (!company) return null;
  // Link público só Business+: sem entitlement, card vira cadeado com CTA de
  // upgrade e a configuração preservada visível (nada é apagado nem editável).
  const planFeatures = resolvePlanFeatures(company);
  if (planFeatures && !planFeatures.publicOrderLink) {
    const trial = isStartTrial(company);
    const config = company.publicOrderConfig;
    return (
      <section aria-labelledby="public-order-settings-title" className="mt-5 min-w-0 rounded-2xl border border-slate-200 bg-white">
        <header className="flex flex-wrap items-start justify-between gap-4 px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-50 text-orange-700"><Link2 className="size-5" aria-hidden /></span>
            <div className="min-w-0">
              <h2 id="public-order-settings-title" className="text-lg font-extrabold text-slate-950">{t("publicOrder.owner.title")}</h2>
              <p className="mt-1 max-w-xl text-sm leading-5 text-slate-600">{t("publicOrder.owner.subtitle")}</p>
            </div>
          </div>
        </header>
        <div className="space-y-4 px-4 pb-4 pt-4 sm:px-6 sm:pb-5">
          <PlanFeatureLock
            title={t("publicOrder.owner.planLockedTitle")}
            hint={t(trial ? "publicOrder.owner.planLockedTrialHint" : "publicOrder.owner.planLockedHint")}
            upgradeLabel={t(trial ? "publicOrder.owner.planLockedTrialUpgrade" : "publicOrder.owner.planLockedUpgrade")}
          />
          <div>
            <p className={labelClass}>{t("publicOrder.owner.preservedConfig")}</p>
            <p className="mt-2 break-all rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">{publicOrderUrl(brand.url, company.slug)}</p>
            <p className="mt-2 text-sm text-slate-600">
              {t(config?.enabled ? "publicOrder.owner.enabled" : "publicOrder.owner.disabled")}
              
            </p>
          </div>
        </div>
      </section>
    );
  }
  // Remonta o rascunho quando a loja/config salva muda (sem efeito).
  return (
    <PublicOrderSettingsForm
      key={`${company.id}:${company.slug}:${JSON.stringify(company.publicOrderConfig ?? null)}`}
      company={company}
      settingsOpen={settingsOpen} onToggle={()=>setSettingsOpen(open=>!open)}
    />
  );
}

function PublicOrderSettingsForm({
  company, settingsOpen, onToggle,
}: {
  settingsOpen:boolean; onToggle:()=>void;
  company: NonNullable<ReturnType<typeof useCompanySettings>["data"]>;
}) {
  const t = useT();
  const toast = useToast();
  const saveSettings = useSaveCompanySettings();
  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(company.slug, company.publicOrderConfig),
  );
  const [copied, setCopied] = useState<"link" | null>(null);
  const [saveError, setSaveError] = useState("");

  const slug = slugifyPublicOrder(draft.slug);
  const link = publicOrderUrl(brand.url, company.slug);
  const slugValid = isValidPublicSlug(slug);
  const publishedEnabled = company.status !== "SUSPENDED" && Boolean(company.publicOrderConfig?.enabled) && isValidPublicSlug(company.slug);
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftFrom(company.slug, company.publicOrderConfig));
  const numericValid = (!draft.depositPercent.trim() || (Number.isFinite(Number(draft.depositPercent)) && Number(draft.depositPercent) >= 0 && Number(draft.depositPercent) <= 100))
    && draft.addons.every((addon) => Number.isFinite(addon.price) && addon.price >= 0)
    && draft.itemOptions.every((option) => Number.isFinite(option.priceDelta));
  const questionsValid = draft.questions.length<=50 && draft.questions.every(questionConfigurationValid) && questionConditionsValid(draft.questions) && (draft.fulfillmentOptions===null||draft.fulfillmentOptions.length>0);
  const catalogValid = draft.visibleItemIds===null || draft.visibleItemIds.length<=500;
  const busy = saveSettings.isPending;
  useWorkspaceDraftGuard(dirty, busy);
  // Sem WhatsApp válido (config ou telefone da loja), o cliente fica sem
  // falar com a loja depois do pedido: ligar o link exige o número. Loja
  // já ligada sem número não é desligada — só recebe o aviso.
  const whatsappDigits = (company.phoneConflict?.publicLink || company.phone || "").replace(/\D/g, "");
  const whatsappValid = /^\d{10,15}$/.test(whatsappDigits);
  const whatsappMissing = draft.enabled && !whatsappValid;
  const blockEnableWithoutWhatsapp = whatsappMissing && !publishedEnabled;

  async function copy(text: string, which: "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      toast.success(
        t("publicOrder.owner.copied"),
      );
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      toast.error(t("publicOrder.owner.copyError"));
    }
  }

  async function save() {
    if (!slugValid || !numericValid || !questionsValid || !catalogValid || busy || !dirty || blockEnableWithoutWhatsapp) return;
    setSaveError("");
    const deposit = draft.depositPercent.trim()
      ? Math.min(100, Math.max(0, Number(draft.depositPercent)))
      : null;
    const config = {
      ...(company.publicOrderConfig ?? {}),
      enabled: draft.enabled,
      visibleItemIds: draft.visibleItemIds,
      cakeDetailItemIds: draft.cakeDetailItemIds,
      scheduleMode: draft.scheduleMode,
      fulfillmentOptions: draft.fulfillmentOptions,
      questions: draft.questions.map(question=>({...question,label:question.label.trim(),helpText:question.helpText?.trim()||null,options:question.options.map(option=>option.trim()).filter(Boolean)})),
      welcomeMessage: draft.welcomeMessage.trim() || null,
      depositPercent: deposit,
      // Fonte única: telefone/capacidade/endereço público moram em
      // Configurações (WhatsApp / Pedidos / Loja); aqui só preserva.
      capacityPerDay: null,
      whatsappNumber: null,
      publicLocationAddress: company.publicOrderConfig?.publicLocationAddress ?? null,
      personalizedRedirectText: draft.personalizedRedirectText.trim() || null,
      addons: draft.addons
        .filter((addon) => addon.label.trim())
        .map((addon, index) => ({
          id: addon.id || `addon-${index + 1}`,
          label: addon.label.trim(),
          price: Number(addon.price) || 0,
        })),
      // Backend guarda mapas por item/categoria; a tela edita lista única.
      itemOptions: Object.fromEntries(
        draft.itemOptions
          .filter((option) => option.label.trim() && option.itemId)
          .reduce<[string, unknown[]][]>((acc, option, index) => {
            const key = String(option.itemId);
            const entry = acc.find(([k]) => k === key) ?? [key, []];
            if (!acc.includes(entry)) acc.push(entry);
            entry[1].push({
              id: option.id || `option-${index + 1}`,
              label: option.label.trim(),
              group: option.group?.trim() || null,
              priceDelta: Number(option.priceDelta) || 0,
            });
            return acc;
          }, []),
      ),
      categoryOptions: Object.fromEntries(
        draft.itemOptions
          .filter((option) => option.label.trim() && !option.itemId)
          .reduce<[string, unknown[]][]>((acc, option, index) => {
            const key = option.category?.trim() || "Geral";
            const entry = acc.find(([k]) => k === key) ?? [key, []];
            if (!acc.includes(entry)) acc.push(entry);
            entry[1].push({
              id: option.id || `option-${index + 1}`,
              label: option.label.trim(),
              group: option.group?.trim() || null,
              priceDelta: Number(option.priceDelta) || 0,
            });
            return acc;
          }, []),
      ),
    };
    try {
      await saveSettings.mutateAsync({ slug, publicOrderConfig: config });
      toast.success(t("publicOrder.owner.saved"));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t("publicOrder.owner.saveError");
      setSaveError(message);
      toast.error(message);
    }
  }

  return (
    <section aria-labelledby="public-order-settings-title" className="mt-5 min-w-0 rounded-2xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-start justify-between gap-4 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-50 text-orange-700"><Link2 className="size-5" aria-hidden /></span>
          <div className="min-w-0">
            <h2 id="public-order-settings-title" className="text-lg font-extrabold text-slate-950">{t("publicOrder.owner.title")}</h2>
            <p className="mt-1 max-w-xl text-sm leading-5 text-slate-600">{t("publicOrder.owner.subtitle")}</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${publishedEnabled ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600"}`}>
          <span className={`size-2 rounded-full ${publishedEnabled ? "bg-emerald-600" : "bg-slate-400"}`} aria-hidden />
          {t(publishedEnabled ? "publicOrder.owner.enabled" : "publicOrder.owner.disabled")}
        </span>
      </header>
      <div className="px-4 pb-4 pt-4 sm:px-6 sm:pb-5">
        <label htmlFor="public-link" className={labelClass}>{t("publicOrder.owner.linkLabel")}</label>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
          <input id="public-link" readOnly value={link} className={`${inputClass} min-w-0 flex-[1_1_17rem] bg-slate-50`} />
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" disabled={!publishedEnabled} onClick={() => void copy(link, "link")} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-bold text-white disabled:cursor-default disabled:opacity-50 sm:flex-none">{copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />} {t("publicOrder.owner.copy")}</button>
            {publishedEnabled && <a href={link} target="_blank" rel="noreferrer" className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600 sm:flex-none"><ExternalLink className="size-4" /> {t("publicOrder.owner.open")}</a>}
            {publishedEnabled && <PublicOrderShareLink url={link} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700 sm:flex-none" />}
          </div>
          <button type="button" aria-expanded={settingsOpen} aria-controls="public-order-settings-editor" onClick={onToggle} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600">
            <Settings2 className="size-4" aria-hidden />{t("publicOrder.owner.configure")}{dirty && <span className="size-2 rounded-full bg-orange-600" aria-hidden />}{settingsOpen ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      {settingsOpen && (
      <div id="public-order-settings-editor" className="border-t border-slate-200 bg-slate-50/50 px-4 py-5 sm:px-6">
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <div className="min-w-0 space-y-4">
              <section aria-labelledby="public-share-title" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <h3 id="public-share-title" className="text-base font-extrabold text-slate-950">{t("publicOrder.owner.sharingTitle")}</h3>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-slate-700">{t("publicOrder.owner.availability")}</span>
                  <button type="button" role="switch" aria-checked={draft.enabled} aria-label={t("publicOrder.owner.availability")} disabled={busy} onClick={() => setDraft({ ...draft, enabled: !draft.enabled })} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-orange-600 disabled:opacity-50 ${draft.enabled ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-700"}`}>
                    <span className={`h-5 w-9 rounded-full p-0.5 ${draft.enabled ? "bg-emerald-600" : "bg-slate-400"}`} aria-hidden><span className={`block size-4 rounded-full bg-white ${draft.enabled ? "ml-auto" : ""}`} /></span>
                    {t(draft.enabled ? "publicOrder.owner.enabled" : "publicOrder.owner.disabled")}
                  </button>
                </div>
                <label htmlFor="public-slug" className={`${labelClass} mt-4`}>{t("publicOrder.owner.slug")}</label>
                <input id="public-slug" value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value })} onBlur={() => setDraft({ ...draft, slug })} aria-invalid={!slugValid} aria-describedby="public-slug-hint" className={`${inputClass} mt-2`} />
                <p id="public-slug-hint" className={`mt-1.5 text-xs leading-5 ${slugValid ? "text-slate-600" : "text-red-700"}`}>{t(slugValid ? "publicOrder.owner.slugHint" : "publicOrder.owner.slugInvalid")}</p>
              </section>
              <WorkspaceLink href={salesChannelHref("whatsapp")} className="px-1 text-sm font-bold text-orange-800 hover:underline">{t("navigation.workspaces.configureWhatsApp")}</WorkspaceLink>
              {whatsappMissing && (
                <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-900">{t("publicOrder.owner.whatsappRequired")}</p>
              )}
            </div>
        <section aria-labelledby="public-config-title" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 id="public-config-title" className="text-base font-extrabold text-slate-950">{t("publicOrder.owner.behaviorTitle")}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="public-welcome" className={labelClass}>
              {t("publicOrder.owner.welcome")}
            </label>
            <textarea
              id="public-welcome"
              rows={2}
              placeholder={t("publicOrder.owner.welcomePlaceholder")}
              value={draft.welcomeMessage}
              onChange={(event) =>
                setDraft({ ...draft, welcomeMessage: event.target.value })
              }
              className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
            />
          </div>
          <div>
            <label htmlFor="public-deposit" className={labelClass}>
              {t("publicOrder.owner.depositPercent")}
            </label>
            <input
              id="public-deposit"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={draft.depositPercent}
              onChange={(event) =>
                setDraft({ ...draft, depositPercent: event.target.value })
              }
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div className="sm:col-span-2 grid gap-2 text-xs leading-5 text-slate-600">
            <p>Capacidade por dia: <strong className="text-slate-800">{company.capacityConflict?.publicLink ?? company.scheduledOrderDailyCapacity ?? "sem limite"}</strong> · <WorkspaceLink href={salesChannelHref("orders")} className="font-bold text-orange-700">{t("navigation.workspaces.configureOrders")}</WorkspaceLink></p>
            <p>Endereço que o cliente vê: <strong className="text-slate-800">{company.publicOrderConfig?.publicLocationAddress || "não mostrado"}</strong> · <WorkspaceLink href="/configuracoes?secao=company" className="font-bold text-orange-700">editar na aba Loja →</WorkspaceLink></p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="public-personalized" className={labelClass}>
              {t("publicOrder.owner.personalizedText")}
            </label>
            <textarea
              id="public-personalized"
              rows={2}
              placeholder={t("publicOrder.owner.personalizedPlaceholder")}
              value={draft.personalizedRedirectText}
              onChange={(event) =>
                setDraft({ ...draft, personalizedRedirectText: event.target.value })
              }
              className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm font-semibold outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
            />
          </div>
        </div>
          </section>
          </div>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <details className="group min-w-0 rounded-2xl border border-slate-200 bg-white">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"><span><span className="block text-base font-extrabold text-slate-950">{t("publicOrder.owner.addonsTitle")}</span><span className="text-xs text-slate-500">{draft.addons.length ? `${draft.addons.length} configurado(s)` : "Nenhum"}</span></span><span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span></summary>
          <fieldset className="min-w-0 border-t border-slate-100 p-4 sm:p-5">
          <legend className="sr-only">{t("publicOrder.owner.addonsTitle")}</legend>
          <p className="text-sm leading-5 text-slate-600">
            {t("publicOrder.owner.addonsHint")}
          </p>
          <ul className="mt-3 space-y-2">
            {draft.addons.map((addon, index) => (
              <li key={addon.id || index} className="grid grid-cols-[minmax(0,1fr)_5.5rem_auto] items-center gap-2">
                <input
                  aria-label={t("publicOrder.owner.addonLabel")}
                  placeholder={t("publicOrder.owner.addonLabel")}
                  value={addon.label}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      addons: draft.addons.map((entry, i) =>
                        i === index ? { ...entry, label: event.target.value } : entry,
                      ),
                    })
                  }
                  className={`${inputClass} flex-1`}
                />
                <input
                  aria-label={t("publicOrder.owner.addonPrice")}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={addon.price}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      addons: draft.addons.map((entry, i) =>
                        i === index
                          ? { ...entry, price: Number(event.target.value) || 0 }
                          : entry,
                      ),
                    })
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  aria-label={`${t("publicOrder.owner.remove")} ${addon.label}`}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      addons: draft.addons.filter((_, i) => i !== index),
                    })
                  }
                  className="grid size-11 cursor-pointer place-items-center rounded-xl text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                addons: [
                  ...draft.addons,
                  { id: `addon-${Date.now()}`, label: "", price: 0 },
                ],
              })
            }
            className="mt-3 flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600"
          >
            <Plus className="size-4" /> {t("publicOrder.owner.addAddon")}
          </button>
          </fieldset>
        </details>

        <details className="group min-w-0 rounded-2xl border border-slate-200 bg-white">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"><span><span className="block text-base font-extrabold text-slate-950">{t("publicOrder.owner.optionsTitle")}</span><span className="text-xs text-slate-500">{draft.itemOptions.length ? `${draft.itemOptions.length} configurada(s)` : "Nenhuma"}</span></span><span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span></summary>
          <fieldset className="min-w-0 border-t border-slate-100 p-4 sm:p-5">
          <legend className="sr-only">{t("publicOrder.owner.optionsTitle")}</legend>
          <p className="text-sm leading-5 text-slate-600">
            {t("publicOrder.owner.optionsHint")}
          </p>
          <ul className="mt-3 space-y-2">
            {draft.itemOptions.map((option, index) => (
              <li key={option.id || index} className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <input
                  aria-label={t("publicOrder.owner.optionLabel")}
                  placeholder={t("publicOrder.owner.optionLabel")}
                  value={option.label}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      itemOptions: draft.itemOptions.map((entry, i) =>
                        i === index ? { ...entry, label: event.target.value } : entry,
                      ),
                    })
                  }
                  className={inputClass}
                />
                <input
                  aria-label={t("publicOrder.owner.optionGroup")}
                  placeholder={t("publicOrder.owner.optionGroup")}
                  value={option.group ?? ""}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      itemOptions: draft.itemOptions.map((entry, i) =>
                        i === index ? { ...entry, group: event.target.value } : entry,
                      ),
                    })
                  }
                  className={inputClass}
                />
                <input
                  aria-label={t("publicOrder.owner.optionCategory")}
                  placeholder={t("publicOrder.owner.optionCategory")}
                  value={option.category ?? ""}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      itemOptions: draft.itemOptions.map((entry, i) =>
                        i === index ? { ...entry, category: event.target.value } : entry,
                      ),
                    })
                  }
                  className={inputClass}
                />
                <input
                  aria-label={t("publicOrder.owner.optionPriceDelta")}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={option.priceDelta}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      itemOptions: draft.itemOptions.map((entry, i) =>
                        i === index
                          ? { ...entry, priceDelta: Number(event.target.value) || 0 }
                          : entry,
                      ),
                    })
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  aria-label={`${t("publicOrder.owner.remove")} ${option.label}`}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      itemOptions: draft.itemOptions.filter((_, i) => i !== index),
                    })
                  }
                  className="grid size-11 cursor-pointer place-items-center rounded-xl text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                itemOptions: [
                  ...draft.itemOptions,
                  { id: `option-${Date.now()}`, label: "", group: "", priceDelta: 0 },
                ],
              })
            }
            className="mt-3 flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600"
          >
            <Plus className="size-4" /> {t("publicOrder.owner.addOption")}
          </button>
          </fieldset>
        </details>
      </div>

          <details className="group min-w-0 rounded-2xl border border-slate-200 bg-white">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"><span><span className="block text-base font-extrabold text-slate-950">Catálogo e perguntas do cliente</span><span className="text-xs text-slate-500">O que aparece no link e o que o cliente responde ao pedir</span></span><span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span></summary>
            <div className="border-t border-slate-100 p-4 sm:p-5">
          <PublicOrderBuilderSettings visibleItemIds={draft.visibleItemIds} questions={draft.questions}
            cakeDetailItemIds={draft.cakeDetailItemIds} scheduleMode={draft.scheduleMode} fulfillmentOptions={draft.fulfillmentOptions}
            onVisibleChange={visibleItemIds=>setDraft(current=>({...current,visibleItemIds}))}
            onQuestionsChange={questions=>setDraft(current=>({...current,questions}))}
            onCakeDetailChange={cakeDetailItemIds=>setDraft(current=>({...current,cakeDetailItemIds}))}
            onScheduleModeChange={scheduleMode=>setDraft(current=>({...current,scheduleMode}))}
            onFulfillmentOptionsChange={fulfillmentOptions=>setDraft(current=>({...current,fulfillmentOptions}))}/>
            </div>
          </details>
        </fieldset>
        {!questionsValid && <p role="alert" className="mt-3 text-sm font-bold text-red-700">{t("publicOrder.builder.invalidQuestions")}</p>}
        {saveError && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{saveError}</p>}
        {!numericValid && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{t("publicOrder.owner.invalidNumbers")}</p>}

      </div>
      )}
      {dirty&&<>        <div aria-hidden="true" className="h-28 sm:h-20"/>
        <footer aria-label={t("publicOrder.builder.saveBar")} className="fixed inset-x-0 bottom-0 z-[80] flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_24px_rgba(25,60,45,0.09)] sm:px-6 lg:left-64">
          <span role="status" className="text-sm font-semibold text-slate-600">{busy?t("publicOrder.owner.saving"):dirty&&(!slugValid||!numericValid||!questionsValid||!catalogValid)?t("publicOrder.builder.saveInvalid"):dirty ? t("publicOrder.owner.unsaved") : t("publicOrder.owner.upToDate")}</span>
          <div className={`grid w-full gap-2 sm:flex sm:w-auto ${dirty?"grid-cols-2":"grid-cols-1"}`}>
            {dirty && <button type="button" disabled={busy} onClick={() => { setDraft(draftFrom(company.slug, company.publicOrderConfig)); setSaveError(""); }} className="min-h-11 cursor-pointer rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{t("publicOrder.owner.discard")}</button>}
            <button type="button" disabled={busy || !slugValid || !numericValid || !questionsValid || !catalogValid || !dirty || blockEnableWithoutWhatsapp} aria-busy={busy} onClick={() => void save()} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-600 px-3 sm:px-5 text-sm font-bold text-white disabled:cursor-default disabled:opacity-40">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}{busy ? t("publicOrder.owner.saving") : t("publicOrder.owner.save")}</button>
          </div>
        </footer></>}
    </section>
  );
}
