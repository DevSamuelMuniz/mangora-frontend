"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  LoaderCircle,
  MessageCircle,
  Plus,
  Save,
  Trash2,
} from "lucide-react";

import { useT } from "@/i18n/provider";
import {
  useCompanySettings,
  useSaveCompanySettings,
} from "@/features/settings/hooks/useSettings";
import {
  isValidPublicSlug,
  normalizePublicOrderConfigOptions,
  publicOrderUrl,
  slugifyPublicOrder,
  whatsappGreetingText,
} from "@/lib/public-order";
import { useToast } from "@/components/ui/toast";
import type {
  PublicOrderAddon,
  PublicOrderConfig,
  PublicOrderConfigItemOption,
} from "@/types/public-order";

/**
 * Configuração do link público pelo dono (na tela de encomendas):
 * ligar/desligar, slug editável, copiar link, boas-vindas, sinal %,
 * capacidade, adicionais e opções/sabores editáveis, texto do desvio
 * personalizado, WhatsApp da loja e saudação pronta para o WhatsApp
 * Business. Catálogo/fotos vêm dos produtos/serviços — nada fixo.
 */

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100";
const labelClass = "block text-xs font-black uppercase tracking-wide text-slate-500";

type Draft = {
  enabled: boolean;
  slug: string;
  welcomeMessage: string;
  depositPercent: string;
  capacityPerDay: string;
  whatsappNumber: string;
  personalizedRedirectText: string;
  addons: PublicOrderAddon[];
  itemOptions: PublicOrderConfigItemOption[];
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
    capacityPerDay:
      config?.capacityPerDay == null ? "" : String(config.capacityPerDay),
    whatsappNumber: config?.whatsappNumber ?? "",
    personalizedRedirectText: config?.personalizedRedirectText ?? "",
    ...normalizePublicOrderConfigOptions(config),
  };
}

export default function PublicOrderSettings() {
  const { data: company } = useCompanySettings();
  if (!company) return null;
  // Remonta o rascunho quando a loja/config salva muda (sem efeito).
  return (
    <PublicOrderSettingsForm
      key={`${company.id}:${company.slug}:${JSON.stringify(company.publicOrderConfig ?? null)}`}
      company={company}
    />
  );
}

function PublicOrderSettingsForm({
  company,
}: {
  company: NonNullable<ReturnType<typeof useCompanySettings>["data"]>;
}) {
  const t = useT();
  const toast = useToast();
  const saveSettings = useSaveCompanySettings();
  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(company.slug, company.publicOrderConfig),
  );
  const [copied, setCopied] = useState<"link" | "greeting" | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://www.mangora.com.br";
  const slug = slugifyPublicOrder(draft.slug);
  const link = publicOrderUrl(origin, slug || company.slug);
  const greeting = whatsappGreetingText(company.tradeName, link);
  const slugValid = isValidPublicSlug(slug);
  const busy = saveSettings.isPending;

  async function copy(text: string, which: "link" | "greeting") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      toast.success(
        t(which === "link" ? "publicOrder.owner.copied" : "publicOrder.owner.greetingCopied"),
      );
      window.setTimeout(() => setCopied(null), 2500);
    } catch {
      toast.error(text);
    }
  }

  async function save() {
    if (!slugValid) return;
    const deposit = draft.depositPercent.trim()
      ? Math.min(100, Math.max(0, Number(draft.depositPercent)))
      : null;
    const capacity = draft.capacityPerDay.trim()
      ? Math.max(0, Math.trunc(Number(draft.capacityPerDay)))
      : null;
    const config = {
      ...(company.publicOrderConfig ?? {}),
      enabled: draft.enabled,
      welcomeMessage: draft.welcomeMessage.trim() || null,
      depositPercent: deposit,
      capacityPerDay: capacity || null,
      whatsappNumber: draft.whatsappNumber.trim() || null,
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
      toast.error(
        cause instanceof Error ? cause.message : t("publicOrder.owner.saveError"),
      );
    }
  }

  return (
    <section
      aria-labelledby="public-order-settings-title"
      className="mt-5 rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h2
            id="public-order-settings-title"
            className="flex items-center gap-2 text-sm font-black text-slate-950"
          >
            <Link2 className="size-4 text-orange-600" /> {t("publicOrder.owner.title")}
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {t("publicOrder.owner.subtitle")}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={draft.enabled}
          disabled={busy}
          onClick={() => setDraft({ ...draft, enabled: !draft.enabled })}
          className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-black transition disabled:opacity-50 ${
            draft.enabled
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {draft.enabled ? t("publicOrder.owner.enabled") : t("publicOrder.owner.disabled")}
        </button>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <label htmlFor="public-slug" className={labelClass}>
            {t("publicOrder.owner.slug")}
          </label>
          <input
            id="public-slug"
            value={draft.slug}
            onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
            onBlur={() => setDraft({ ...draft, slug })}
            aria-invalid={!slugValid}
            className={`${inputClass} mt-1.5`}
          />
          <p className={`mt-1 text-[11px] font-semibold ${slugValid ? "text-slate-400" : "text-red-600"}`}>
            {slugValid ? t("publicOrder.owner.slugHint") : t("publicOrder.owner.slugInvalid")}
          </p>
          <label htmlFor="public-link" className={`${labelClass} mt-3`}>
            {t("publicOrder.owner.linkLabel")}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input id="public-link" readOnly value={link} className={`${inputClass} flex-1 bg-slate-50`} />
            <button
              type="button"
              onClick={() => void copy(link, "link")}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-orange-600 px-3 text-sm font-black text-white hover:bg-orange-700"
            >
              {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />}
              {t("publicOrder.owner.copy")}
            </button>
            <a
              href={link}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="size-4" /> {t("publicOrder.owner.open")}
            </a>
          </div>
          <p className="mt-2 text-[11px] font-semibold leading-4 text-slate-400">
            {t("publicOrder.owner.catalogNote")}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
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
          <div>
            <label htmlFor="public-capacity" className={labelClass}>
              {t("publicOrder.owner.capacity")}
            </label>
            <input
              id="public-capacity"
              type="number"
              inputMode="numeric"
              min={0}
              value={draft.capacityPerDay}
              onChange={(event) =>
                setDraft({ ...draft, capacityPerDay: event.target.value })
              }
              className={`${inputClass} mt-1.5`}
            />
            <p className="mt-1 text-[11px] font-semibold text-slate-400">
              {t("publicOrder.owner.capacityHint")}
            </p>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="public-whatsapp" className={labelClass}>
              {t("publicOrder.owner.whatsappNumber")}
            </label>
            <input
              id="public-whatsapp"
              type="tel"
              inputMode="tel"
              placeholder="(00) 00000-0000"
              value={draft.whatsappNumber}
              onChange={(event) =>
                setDraft({ ...draft, whatsappNumber: event.target.value })
              }
              className={`${inputClass} mt-1.5`}
            />
            <p className="mt-1 text-[11px] font-semibold text-slate-400">
              {t("publicOrder.owner.whatsappHint")}
            </p>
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
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <fieldset className="rounded-2xl bg-white p-4 shadow-sm">
          <legend className="px-1 text-sm font-black text-slate-950">
            {t("publicOrder.owner.addonsTitle")}
          </legend>
          <p className="text-[11px] font-semibold leading-4 text-slate-400">
            {t("publicOrder.owner.addonsHint")}
          </p>
          <ul className="mt-3 space-y-2">
            {draft.addons.map((addon, index) => (
              <li key={addon.id || index} className="flex gap-2">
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
                  className={`${inputClass} w-24`}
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
                  className="rounded-xl p-2.5 text-slate-400 hover:text-red-600"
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
            className="mt-3 flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-orange-300 px-3 text-sm font-black text-orange-700 hover:bg-orange-50"
          >
            <Plus className="size-4" /> {t("publicOrder.owner.addAddon")}
          </button>
        </fieldset>

        <fieldset className="rounded-2xl bg-white p-4 shadow-sm">
          <legend className="px-1 text-sm font-black text-slate-950">
            {t("publicOrder.owner.optionsTitle")}
          </legend>
          <p className="text-[11px] font-semibold leading-4 text-slate-400">
            {t("publicOrder.owner.optionsHint")}
          </p>
          <ul className="mt-3 space-y-2">
            {draft.itemOptions.map((option, index) => (
              <li key={option.id || index} className="flex flex-wrap gap-2">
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
                  className={`${inputClass} min-w-32 flex-1`}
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
                  className={`${inputClass} w-32`}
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
                  className={`${inputClass} w-32`}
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
                  className={`${inputClass} w-24`}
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
                  className="rounded-xl p-2.5 text-slate-400 hover:text-red-600"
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
            className="mt-3 flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-orange-300 px-3 text-sm font-black text-orange-700 hover:bg-orange-50"
          >
            <Plus className="size-4" /> {t("publicOrder.owner.addOption")}
          </button>
        </fieldset>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#193511] p-4 text-[#FBF2E4]">
        <MessageCircle className="size-6 shrink-0 text-[#F89E09]" />
        <div className="min-w-56 flex-1">
          <p className="text-sm font-black">{t("publicOrder.owner.greetingTitle")}</p>
          <p className="mt-0.5 text-xs leading-5 text-[#FBF2E4]/75">
            {t("publicOrder.owner.greetingHint")}
          </p>
          <p className="mt-2 rounded-xl bg-white/10 p-3 text-xs leading-5">{greeting}</p>
        </div>
        <button
          type="button"
          onClick={() => void copy(greeting, "greeting")}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#F89E09] px-4 text-sm font-black text-[#193511]"
        >
          {copied === "greeting" ? <Check className="size-4" /> : <Copy className="size-4" />}
          {t("publicOrder.owner.greetingCopy")}
        </button>
      </div>

      <button
        type="button"
        disabled={busy || !slugValid}
        onClick={() => void save()}
        className="mt-4 flex h-12 items-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-black text-white shadow-sm hover:bg-orange-700 disabled:opacity-50"
      >
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />}
        {busy ? t("publicOrder.owner.saving") : t("publicOrder.owner.save")}
      </button>
    </section>
  );
}
