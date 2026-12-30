"use client";

import WorkspaceLink from "@/components/dashboard/WorkspaceLink";
import { isSalesChannelTab, salesChannelHref } from "@/lib/workspaces";
import OperationPinSettings from "@/components/settings/OperationPinSettings";
import SegmentPicker from "@/components/segments/SegmentPicker";
import { MODULE_KEYS, MODULE_LABELS, normalizeSegment, resolveModules, type ModuleKey, type SegmentKey } from "@/lib/segments";
import AccountSecurity from "@/components/security/AccountSecurity";

import { useFormatters } from "@/i18n/provider";

import { FormEvent, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import SettingsSaveBar from "@/components/ui/SettingsSaveBar";
import ModalDialog from "@/components/ui/ModalDialog";
import { useWorkspaceDraftGuard } from "@/lib/hooks/useWorkspaceDraftGuard";
import { settingsFormSnapshot } from "@/lib/settings-draft";
import { Bell, Building2, CalendarClock, KeyRound, LayoutGrid, Link2, LoaderCircle, MessageCircle, Monitor, ShieldCheck, ShoppingCart, SlidersHorizontal, type LucideIcon } from "lucide-react";
import WhatsappAutoSettings from "@/components/public-order/WhatsappAutoSettings";
import { brand } from "@/lib/brand";
import { publicOrderUrl, whatsappGreetingText } from "@/lib/public-order";
import PublicOrderSettings from "@/components/public-order/PublicOrderSettings";
import type { CompanySettings, SettingsTab } from "@/types/settings";

import { useI18n, useT } from "@/i18n/provider";
import { localeLabels, locales as supportedLocales, type Locale } from "@/i18n/config";
import { CURRENCY_CODES, REGION_CODES, TIME_ZONE_OPTIONS, currencyName, regionName } from "@/lib/regional/options";
import {
  useAccountPreferences,
  useChangePassword,
  useCompanySettings,
  useDeleteSession,
  useRevokeOtherSessions,
  useSaveCompanySettings,
  useSecurityOverview,
  useUpdatePreferences,
} from "@/features/settings/hooks/useSettings";

// Abas nomeadas pelo que o dono procura. Cada dado tem uma aba só:
// telefone/WhatsApp mora em "WhatsApp", capacidade em "Pedidos e
// encomendas", endereço público em "Loja" — o resto só aponta pra cá.
// Ordem pela frequência do dono, não pela ordem do código: o que ele
// mexe toda semana primeiro; área/módulos, segurança e preferências
// (padrão que quase nunca muda) por último.
const settingsTabs: { id: SettingsTab; labelKey: string; descriptionKey: string; icon: LucideIcon }[] = [
  { id: "company", labelKey: "company", descriptionKey: "companyDescription", icon: Building2 },
  { id: "publicLink", labelKey: "publicLink", descriptionKey: "publicLinkDescription", icon: Link2 },
  { id: "whatsapp", labelKey: "whatsapp", descriptionKey: "whatsappDescription", icon: MessageCircle },
  { id: "orders", labelKey: "orders", descriptionKey: "ordersDescription", icon: CalendarClock },
  { id: "sales", labelKey: "sales", descriptionKey: "salesDescription", icon: ShoppingCart },
  { id: "notifications", labelKey: "notifications", descriptionKey: "notificationsDescription", icon: Bell },
  { id: "segment", labelKey: "segment", descriptionKey: "segmentDescription", icon: LayoutGrid },
  { id: "security", labelKey: "security", descriptionKey: "securityDescription", icon: ShieldCheck },
  { id: "preferences", labelKey: "preferences", descriptionKey: "preferencesDescription", icon: SlidersHorizontal },
];

const commercialTabs = settingsTabs.filter(({ id }) => isSalesChannelTab(id));
const generalTabs = settingsTabs.filter(({ id }) => !isSalesChannelTab(id));

export default function SettingsPanel({ initialTab = "company", commercial = false, showSalesChannels = false }: {
  initialTab?: SettingsTab;
  commercial?: boolean;
  showSalesChannels?: boolean;
}) {
  const t = useT();
  const tabs = commercial ? commercialTabs : generalTabs;
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const channelsAvailable = !commercial && showSalesChannels;
  const { data: company = null, isLoading: loading, error: loadError } = useCompanySettings();
  const saveMutation = useSaveCompanySettings();
  const preferencesMutation = useUpdatePreferences(); const saving = saveMutation.isPending || preferencesMutation.isPending;
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");
  const { locale, setLocale } = useI18n();
  const preferencesQuery = useAccountPreferences(activeTab === "preferences");
  const [formVersion, setFormVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<SettingsTab | null>(null);
  const formId = useId();
  const formRef = useRef<HTMLFormElement | null>(null);
  const baselineRef = useRef("");
  const submittingRef = useRef(false);
  const dirtyRef = useRef(false);
  useWorkspaceDraftGuard(dirty, saving, dirtyRef);
  const bindForm = useCallback((form: HTMLFormElement | null) => {
    formRef.current = form;
    if (form) { baselineRef.current = settingsFormSnapshot(form); dirtyRef.current = false; setDirty(false); }
  }, []);
  function syncDraft() {
    queueMicrotask(() => {
      if (!formRef.current || submittingRef.current) return;
      const changed = settingsFormSnapshot(formRef.current) !== baselineRef.current;
      dirtyRef.current = changed;
      setDirty(changed);
      if (changed) setSuccess("");
    });
  }
  function commitDraft() {
    dirtyRef.current = false;
    setDirty(false);
    setFormVersion(value => value + 1);
  }
  function openTab(next: SettingsTab) {
    setActiveTab(next);
    setActionError("");
    setSuccess("");
    dirtyRef.current = false;
    setDirty(false);
    setPendingTab(null);
  }
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingBottom;
    root.style.scrollPaddingBottom = "calc(10rem + env(safe-area-inset-bottom))";
    return () => { root.style.scrollPaddingBottom = previous; };
  }, []);

  const errorMessage = actionError || (loadError instanceof Error ? loadError.message : "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || saving || !dirtyRef.current) return;
    const data = new FormData(event.currentTarget);
    submittingRef.current = true;
    let payload: Record<string, unknown>;
    if (activeTab === "company") {
      payload = {
        legalName: data.get("legalName"), tradeName: data.get("tradeName"), document: data.get("document"),
        email: data.get("email"),
        postalCode: data.get("postalCode"), street: data.get("street"), number: data.get("number"),
        city: data.get("city"), state: data.get("state"),
        // Endereço que o cliente vê mora aqui (Loja); as chaves legadas
        // de telefone/capacidade nunca voltam no JSON.
        publicOrderConfig: {
          ...(company?.publicOrderConfig ?? {}),
          whatsappNumber: null, capacityPerDay: null,
          publicLocationAddress: String(data.get("publicLocationAddress") ?? "").trim() || null,
        },
      };
    }
    else if (activeTab === "segment") {
      payload = {};
      // segment/modules no PATCH são só do OWNER: só entram no payload
      // quando o dono realmente alterou, como mapa parcial de módulos.
      if (data.get("segmentTouched") === "1") payload.segment = data.get("segment");
      const modulesPayload = String(data.get("modulesPayload") ?? "");
      if (modulesPayload) {
        try { payload.modules = JSON.parse(modulesPayload) as Record<string, boolean>; } catch { /* payload inválido não é enviado */ }
      }
    }
    else if (activeTab === "whatsapp") payload = { phone: String(data.get("phone") ?? "").replace(/\D/g, "") };
    else if (activeTab === "orders") payload = {
      scheduledOrderDailyCapacity: String(data.get("scheduledOrderDailyCapacity") ?? "").trim() ? Number(data.get("scheduledOrderDailyCapacity")) : null,
      kitchenAutoPrint: data.get("kitchenAutoPrint") === "on",
      kitchenPrintFormat: data.get("kitchenPrintFormat"),
      scheduledOrderAutoPrint: data.get("scheduledOrderAutoPrint") === "on",
      scheduledOrderPrintFormat: data.get("scheduledOrderPrintFormat"),
      scheduledOrderShowBalance: data.get("scheduledOrderShowBalance") === "on",
    };
    else if (activeTab === "preferences") {
      try {
        setActionError(""); setSuccess("");
        const nextLocale = String(data.get("locale") ?? locale) as Locale;
        await preferencesMutation.mutateAsync({
          locale: nextLocale,
          country: String(data.get("country") ?? ""),
          preferredCurrency: String(data.get("preferredCurrency") ?? ""),
          timezone: String(data.get("timezone") ?? ""),
        });
        commitDraft(); setSuccess(t("settings.panel.savedRegional"));
        if (nextLocale !== locale) setLocale(nextLocale);
      } catch (cause) {
        setActionError(cause instanceof Error ? cause.message : t("settings.panel.errors.saveRegional"));
      } finally { submittingRef.current = false; }
      return;
    }
    else if (activeTab === "sales") payload = {
      defaultPayment: data.get("defaultPayment"), maximumDiscount: Number(data.get("maximumDiscount")),
      requireCustomer: data.get("requireCustomer") === "on", allowPendingSales: data.get("allowPendingSales") === "on", allowNegativeStock: data.get("allowNegativeStock") === "on",
    };
    else if (activeTab === "notifications") payload = {
      lowStockNotification: data.get("lowStockNotification") === "on",
      overdueAccountNotification: data.get("overdueAccountNotification") === "on",
      saleNotification: data.get("saleNotification") === "on",
      summaryEmail: data.get("summaryEmail"), summaryFrequency: data.get("summaryFrequency"),
      monthlyReportEnabled: data.get("monthlyReportEnabled") === "on",
      monthlyReportEmail: data.get("monthlyReportEmail"),
    };
    else payload = {
      sessionTimeout: Number(data.get("sessionTimeout")),
      loginAttempts: Number(data.get("loginAttempts")),
      requirePasswordForRecords: data.get("requirePasswordForRecords") === "on",
      requirePasswordForSaleReturns: data.get("requirePasswordForSaleReturns") === "on",
    };

    try {
      setActionError(""); setSuccess("");
      await saveMutation.mutateAsync(payload);
      commitDraft(); setSuccess(t("settings.panel.saved"));
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : t("settings.panel.errors.save")); } finally { submittingRef.current = false; }
  }

  const tab = tabs.find((item) => item.id === activeTab) ?? tabs[0];
  const ActiveIcon = tab.icon;
  if (loading) return <div className="flex min-h-72 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin" />{t("settings.panel.loading")}</div>;

  return <section>
    <div>
      <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">{t(commercial ? "navigation.workspaces.channels" : "settings.panel.title")}</h1>
      <p className="mt-1 text-xs text-slate-500">{t(commercial ? "navigation.workspaces.channelsDescription" : "settings.panel.subtitle")}</p>
    </div>
    {errorMessage && !company ? <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">{errorMessage}</div> : company && <div className="mt-5 grid items-start gap-4 lg:grid-cols-[240px_1fr]">
      <nav aria-label={t("settings.panel.navigation")} className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm lg:sticky lg:top-20">
        <div className="flex min-w-max gap-1 lg:min-w-0 lg:flex-col">
          {tabs.map(({ id, icon: Icon, labelKey, descriptionKey }) => {
            const active = activeTab === id;
            const className = `flex min-w-44 items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-orange-600 lg:min-w-0 ${active ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-50"}`;
            const content = <>
              <span className={`flex size-8 items-center justify-center rounded-lg ${active ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"}`}><Icon className="size-4" aria-hidden="true" /></span>
              <span><span className="block text-xs font-bold">{t(`settings.panel.tabs.${labelKey}`)}</span><span className="block text-[10px] text-slate-500">{t(`settings.panel.tabs.${descriptionKey}`)}</span></span>
            </>;
            if (commercial && isSalesChannelTab(id)) {
              return <WorkspaceLink key={id} href={salesChannelHref(id)} aria-current={active ? "page" : undefined} className={className}>{content}</WorkspaceLink>;
            }
            return <button key={id} type="button" disabled={saving} aria-pressed={active} className={className} onClick={() => {
              if (active || saving) return;
              if (dirtyRef.current) setPendingTab(id);
              else openTab(id);
            }}>{content}</button>;
          })}
          {channelsAvailable && <WorkspaceLink href={salesChannelHref()} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-bold text-orange-800 hover:bg-orange-50 lg:mt-1 lg:border-t lg:border-slate-100">
            <Link2 className="size-4" aria-hidden="true" />{t("navigation.workspaces.channels")}
          </WorkspaceLink>}
        </div>
      </nav>
      <div className="min-w-0 space-y-4 pb-4">{activeTab === "publicLink" ? <PublicOrderSettings /> : <>{activeTab === "security" && <><OperationPinSettings /><AccountSecurity embedded /></>}
      {activeTab === "preferences" && !preferencesQuery.data ? <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">{preferencesQuery.error ? <Alert tone="error">{preferencesQuery.error.message}<button type="button" onClick={() => void preferencesQuery.refetch()} className="underline">{t("common.actions.refresh")}</button></Alert> : <p role="status">{t("settings.panel.loading")}</p>}</div> : <form id={formId} key={`${company.id}:${activeTab}:${formVersion}`} ref={bindForm} onChange={syncDraft} onSubmit={handleSubmit} onInvalid={() => setActionError(t("settings.panel.saveBar.invalid"))} className="space-y-4" aria-busy={saving}><fieldset disabled={saving} className="min-w-0 space-y-4"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><div className="flex size-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><ActiveIcon className="size-4" /></div><div><h2 className="text-sm font-bold text-slate-950">{t(`settings.panel.tabs.${tab.labelKey}`)}</h2><p className="text-[10px] text-slate-400">{t(`settings.panel.tabs.${tab.descriptionKey}`)}</p></div></div><div className="mt-4">{activeTab === "company" && <CompanyForm company={company} showSalesChannels={channelsAvailable} />}{activeTab === "segment" && <SegmentForm company={company} onDraftChange={syncDraft} />}{activeTab === "whatsapp" && <WhatsappForm company={company} />}{activeTab === "orders" && <OrdersForm company={company} />}{activeTab === "preferences" && <PreferencesForm preferences={preferencesQuery.data!} />}{activeTab === "sales" && <SalesForm company={company} />}{activeTab === "notifications" && <NotificationsForm company={company} />}{activeTab === "security" && <SecurityForm company={company} />}</div></div>
      </fieldset></form>}
      {activeTab === "whatsapp" && <><WhatsappAutoSettings /><WhatsappGreeting company={company} /></>}
      <SettingsSaveBar formId={formId} dirty={dirty} saving={saving} disabled={activeTab === "preferences" && !preferencesQuery.data} status={activeTab === "preferences" && !preferencesQuery.data ? t("settings.panel.loading") : dirty ? t("settings.panel.saveBar.dirty") : t("settings.panel.saveBar.clean")} success={success} error={errorMessage} submitLabel={t("settings.panel.submit")} savingLabel={t("settings.panel.saving")} />
      </>}
      </div>
    </div>}
    {pendingTab && <ModalDialog title={t("settings.panel.saveBar.discardTitle")} onClose={() => setPendingTab(null)}>
      <p className="text-sm leading-relaxed text-slate-700">{t("settings.panel.saveBar.discardDescription")}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setPendingTab(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold">{t("settings.panel.saveBar.keepEditing")}</button>
        <button type="button" onClick={() => openTab(pendingTab)} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-bold text-white">{t("settings.panel.saveBar.discard")}</button>
      </div>
    </ModalDialog>}
  </section>;
}

function CompanyForm({ company, showSalesChannels }: { company: CompanySettings; showSalesChannels: boolean }) {
  const t = useT();
  return (
    <div className="space-y-5">
      <Section title="Como o cliente vê sua loja">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("settings.panel.company.tradeName")} id="tradeName"><input id="tradeName" name="tradeName" required minLength={2} defaultValue={company.tradeName} className={inputClass} /></Field>
          <Field label="E-mail da loja (cobrança e avisos)" id="email"><input id="email" name="email" type="email" defaultValue={company.email ?? ""} className={inputClass} /></Field>
        </div>
      </Section>
      {showSalesChannels && <WorkspaceLink href={salesChannelHref("whatsapp")} className="text-sm font-bold text-orange-800 hover:underline">{t("navigation.workspaces.configureWhatsApp")}</WorkspaceLink>}
      <Advanced title="Dados de cadastro" summary="Razão social, CPF/CNPJ e endereço de cadastro — só você vê, nunca é publicado">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("settings.panel.company.legalName")} id="legalName"><input id="legalName" name="legalName" minLength={2} defaultValue={company.legalName ?? ""} className={inputClass} /></Field>
          <Field label={t("settings.panel.company.document")} id="document"><input id="document" name="document" defaultValue={company.document ?? ""} inputMode="numeric" placeholder={t("settings.panel.company.documentPlaceholder")} className={inputClass} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("settings.panel.company.zip")} id="postalCode"><input id="postalCode" name="postalCode" defaultValue={company.postalCode ?? ""} className={inputClass} /></Field>
        <Field label={t("settings.panel.company.street")} id="street" className="lg:col-span-2"><input id="street" name="street" defaultValue={company.street ?? ""} className={inputClass} /></Field>
        <Field label={t("settings.panel.company.number")} id="number"><input id="number" name="number" defaultValue={company.number ?? ""} className={inputClass} /></Field>
        <Field label={t("settings.panel.company.city")} id="city" className="lg:col-span-2"><input id="city" name="city" defaultValue={company.city ?? ""} className={inputClass} /></Field>
        <Field label={t("settings.panel.company.state")} id="state"><input id="state" name="state" maxLength={2} defaultValue={company.state ?? ""} className={inputClass} /></Field>
        </div>
      </Advanced>
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">Endereço que o cliente vê no link público</h3>
        <p className="mb-2 mt-1 text-[11px] leading-4 text-slate-500">É o endereço de retirada/localização mostrado na vitrine e no acompanhamento do pedido. Deixe vazio para não mostrar endereço ao cliente — o endereço de cadastro acima nunca é publicado sozinho.</p>
        <input id="publicLocationAddress" name="publicLocationAddress" maxLength={300} defaultValue={company.publicOrderConfig?.publicLocationAddress ?? ""} placeholder="Rua, número, bairro, cidade" className={inputClass} />
      </div>
    </div>
  );
}

function SegmentForm({ company, onDraftChange }: { company: CompanySettings; onDraftChange: () => void }) {
  const [segment, setSegment] = useState<SegmentKey>(() => normalizeSegment(company.presetSegment ?? company.segment));
  const [segmentTouched, setSegmentTouched] = useState(false);
  const [initialModules] = useState<Set<ModuleKey>>(() => resolveModules(normalizeSegment(company.presetSegment ?? company.segment), company.modules));
  const [modules, setModules] = useState<Set<ModuleKey>>(() => new Set(initialModules));
  const [modulesTouched, setModulesTouched] = useState(false);
  function changeSegment(next: SegmentKey) {
    if (next === segment) return; setSegment(next);
    setSegmentTouched(true);
    setModules(resolveModules(next));
    setModulesTouched(true); onDraftChange();
  }
  function toggleModule(key: ModuleKey, enabled: boolean) {
    setModules((current) => { const next = new Set(current); if (enabled) next.add(key); else next.delete(key); return next; });
    setModulesTouched(true); onDraftChange();
  }
  const changedModules = modulesTouched
    ? MODULE_KEYS.filter((key) => segmentTouched || modules.has(key) !== initialModules.has(key))
    : [];

  return (
    <div className="space-y-5">
      <input type="hidden" name="segment" value={segment} />
      <input type="hidden" name="segmentTouched" value={segmentTouched ? "1" : "0"} />
      <input type="hidden" name="modulesPayload" value={changedModules.length ? JSON.stringify(Object.fromEntries(changedModules.map((key) => [key, modules.has(key)]))) : ""} />
      <div>
        <h3 className="text-xs font-bold text-slate-800">Área do negócio</h3>
        <p className="mb-3 mt-1 text-[11px] leading-4 text-slate-500">O segmento muda menu, tela inicial e vocabulário desta loja. Trocar de área não apaga nenhum dado: produtos, clientes, vendas, caixa e financeiro continuam intactos.</p>
        <SegmentPicker value={segment} onChange={changeSegment} />
      </div>
      <Advanced title="Módulos desta loja" summary={`${modules.size} de ${MODULE_KEYS.length} ligados — desligar só esconde a tela do menu, o histórico continua`}>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODULE_KEYS.map((key) => (
            <label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3">
              <span><span className="block text-xs font-bold text-slate-700">{MODULE_LABELS[key].label}</span><span className="text-[10px] text-slate-400">{MODULE_LABELS[key].hint}</span></span>
              <span className="relative shrink-0">
                <input type="checkbox" name={`module:${key}`} checked={modules.has(key)} onChange={(event) => toggleModule(key, event.target.checked)} className="peer sr-only" />
                <span className="block h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-orange-600" />
                <span className="absolute left-1 top-1 size-4 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" />
              </span>
            </label>
          ))}
        </div>
      </Advanced>
    </div>
  );
}

function WhatsappForm({ company }: { company: CompanySettings }) {
  const conflict = company.phoneConflict;
  const effective = conflict?.publicLink || company.phone || "";
  return (
    <div className="space-y-4">
      <p className="text-[11px] leading-4 text-slate-500">Um número só para a loja inteira: é ele que o cliente usa para falar com você depois do pedido pelo link, e é para ele que o resumo cai quando o envio automático está conectado em outro aparelho.</p>
      {conflict && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-5 text-amber-900">
          Encontramos dois números diferentes cadastrados: {conflict.registered || "—"} no cadastro da loja e {conflict.publicLink} no link público. O campo abaixo já vem com o do link público, que é o que o cliente usa hoje. Confira, ajuste se precisar e salve: fica um número só.
        </p>
      )}
      <Field label="WhatsApp da loja (com DDD)" id="phone">
        <input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={effective} placeholder="(81) 99999-9999" className={inputClass} />
      </Field>
      <p className="text-[11px] leading-4 text-slate-500">O <strong>número conectado</strong> no envio automático abaixo é outra coisa: é o aparelho pareado por QR code que manda o resumo sozinho. Ele pode ser o mesmo número da loja ou um número separado só para isso.</p>
    </div>
  );
}

function WhatsappGreeting({ company }: { company: CompanySettings }) {
  const [copied, setCopied] = useState(false);
  const greeting = whatsappGreetingText(company.tradeName, publicOrderUrl(brand.url, company.slug));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="text-base font-extrabold text-slate-950">Mensagem pronta de boas-vindas</h3>
      <p className="mt-1 text-sm leading-5 text-slate-600">Cole no WhatsApp Business da loja como mensagem de saudação: quem chamar recebe o link para pedir.</p>
      <p className="mt-3 break-words rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">{greeting}</p>
      <button type="button" onClick={() => { void navigator.clipboard.writeText(greeting).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }); }} className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100">
        {copied ? "Copiada!" : "Copiar mensagem"}
      </button>
    </section>
  );
}

function OrdersForm({ company }: { company: CompanySettings }) {
  const conflict = company.capacityConflict;
  return (
    <div className="space-y-5">
      <p className="text-[11px] leading-4 text-slate-500">Capacidade e impressão de pedidos e encomendas, num lugar só. Vale para a agenda interna e para o link público.</p>
      {conflict && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-5 text-amber-900">
          Encontramos duas capacidades diferentes: {conflict.registered ?? "sem limite"} na agenda e {conflict.publicLink} no link público. O campo abaixo vem com a do link público. Confira e salve: fica um valor só.
        </p>
      )}
      <Field label="Capacidade por dia (vazio = sem limite)" id="scheduledOrderDailyCapacity">
        <input id="scheduledOrderDailyCapacity" name="scheduledOrderDailyCapacity" type="number" inputMode="numeric" min={1} max={10000} defaultValue={conflict?.publicLink ?? company.scheduledOrderDailyCapacity ?? ""} className={inputClass} />
      </Field>
      <p className="-mt-3 text-[11px] text-slate-500">Ao atingir a capacidade, o sistema avisa — não bloqueia o pedido.</p>
      <Advanced title="Impressão" summary="Comanda da cozinha e ficha da encomenda">
        <Toggle name="kitchenAutoPrint" title="Imprimir comanda da cozinha automaticamente" description="Ao lançar um pedido, a comanda sai direto na impressora." defaultChecked={company.kitchenAutoPrint ?? true} />
        <Toggle name="scheduledOrderAutoPrint" title="Imprimir ficha da encomenda automaticamente" description="Ao criar ou confirmar uma encomenda, a ficha sai direto." defaultChecked={company.scheduledOrderAutoPrint ?? true} />
        <Toggle name="scheduledOrderShowBalance" title="Mostrar saldo a receber na ficha" description="Total menos o sinal já pago, impresso na ficha da encomenda." defaultChecked={Boolean(company.scheduledOrderShowBalance)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Papel da comanda da cozinha" id="kitchenPrintFormat">
          <select id="kitchenPrintFormat" name="kitchenPrintFormat" defaultValue={company.kitchenPrintFormat ?? "THERMAL_80"} className={inputClass}><option value="THERMAL_80">Térmica 80mm</option><option value="A4">A4</option></select>
        </Field>
        <Field label="Papel da ficha da encomenda" id="scheduledOrderPrintFormat">
          <select id="scheduledOrderPrintFormat" name="scheduledOrderPrintFormat" defaultValue={company.scheduledOrderPrintFormat ?? "THERMAL_80"} className={inputClass}><option value="THERMAL_80">Térmica 80mm</option><option value="A4">A4</option></select>
        </Field>
      </div>
      </Advanced>
    </div>
  );
}

function PreferencesForm({ preferences }: { preferences: import("@/features/settings/hooks/useSettings").RegionalPreferences }) {
  const t = useT();
  const { locale } = useI18n();
  const current = [localeLabels[(preferences?.locale ?? locale) as Locale]?.label, regionName(preferences?.country ?? "BR", locale), preferences?.preferredCurrency ?? "BRL", preferences?.timezone ?? "America/Sao_Paulo"].join(" · ");
  return <div className="space-y-4">
    <p className="text-sm text-slate-600">Padrão da sua conta: <strong className="text-slate-900">{current}</strong></p>
    <Advanced title="Alterar idioma, país, moeda e fuso" summary="Quase nunca precisa mudar">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.regional.language")} id="locale"><select id="locale" name="locale" defaultValue={preferences?.locale ?? locale} className={inputClass}>{supportedLocales.map((item) => <option key={item} value={item}>{localeLabels[item].label}</option>)}</select></Field>
        <Field label={t("settings.regional.country")} id="country"><select id="country" name="country" defaultValue={preferences?.country ?? "BR"} className={inputClass}>{REGION_CODES.map((code) => <option key={code} value={code}>{regionName(code, locale)}</option>)}</select></Field>
        <Field label={t("settings.regional.currency")} id="preferredCurrency"><select id="preferredCurrency" name="preferredCurrency" defaultValue={preferences?.preferredCurrency ?? "BRL"} className={inputClass}>{CURRENCY_CODES.map((code) => <option key={code} value={code}>{code} — {currencyName(code, locale)}</option>)}</select></Field>
        <Field label={t("settings.regional.timezone")} id="timezone"><select id="timezone" name="timezone" defaultValue={preferences?.timezone ?? "America/Sao_Paulo"} className={inputClass}>{TIME_ZONE_OPTIONS.map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select></Field>
      </div>
    </Advanced>
  </div>;
}

function SalesForm({ company }: { company: CompanySettings }) { const t = useT(); return <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2"><Field label={t("settings.panel.sales.defaultPayment")} id="defaultPayment"><select id="defaultPayment" name="defaultPayment" defaultValue={company.defaultPayment} className={inputClass}><option value="PIX">PIX</option><option value="CASH">Dinheiro</option><option value="DEBIT_CARD">Cartão de débito</option><option value="CREDIT_CARD">Cartão de crédito</option><option value="BOLETO">Boleto</option></select></Field><Field label={t("settings.panel.sales.maxDiscount")} id="maximumDiscount"><input id="maximumDiscount" name="maximumDiscount" type="number" min={0} max={100} step="0.5" defaultValue={company.maximumDiscount} className={inputClass} /></Field></div><SettingsGroup title={t("settings.panel.sales.rulesApplied")}><Toggle name="requireCustomer" title={t("settings.panel.sales.requireCustomerTitle")} description={t("settings.panel.sales.requireCustomerHint")} defaultChecked={company.requireCustomer} /><Toggle name="allowPendingSales" title={t("settings.panel.sales.allowPendingSalesTitle")} description={t("settings.panel.notifications.receivablesNote")} defaultChecked={company.allowPendingSales} /><Toggle name="allowNegativeStock" title={t("settings.panel.sales.allowNegativeStockTitle")} description="Permite vender/pedir mais do que o disponível (desligado: bloqueia a operação)." defaultChecked={company.allowNegativeStock} /></SettingsGroup></div>; }
function NotificationsForm({ company }: { company: CompanySettings }) {
  const t = useT();
  return <div className="space-y-5">
    <SettingsGroup title={t("settings.panel.notifications.systemTitle")}>
      <Toggle name="lowStockNotification" title={t("settings.panel.notifications.lowStockTitle")} description={t("settings.panel.notifications.lowStockHint")} defaultChecked={company.lowStockNotification} />
      <Toggle name="overdueAccountNotification" title={t("settings.panel.notifications.overdueTitle")} description={t("settings.panel.notifications.overdueHint")} defaultChecked={company.overdueAccountNotification} />
      <Toggle name="saleNotification" title={t("settings.panel.notifications.newSalesTitle")} description={t("settings.panel.notifications.digestHint")} defaultChecked={company.saleNotification} />
    </SettingsGroup>
    <Advanced title="Resumos por e-mail" summary="Resumo do dia e relatório do mês — sem preencher, vão para o e-mail da loja">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.panel.notifications.summaryEmail")} id="summaryEmail"><input id="summaryEmail" name="summaryEmail" type="email" defaultValue={company.summaryEmail ?? ""} placeholder="Usar o e-mail da loja" className={inputClass} /></Field>
        <Field label={t("settings.panel.notifications.frequencyTitle")} id="summaryFrequency"><select id="summaryFrequency" name="summaryFrequency" defaultValue={company.summaryFrequency} className={inputClass}><option value="daily">{t("settings.panel.notifications.daily")}</option><option value="weekly">{t("settings.panel.notifications.weekly")}</option><option value="disabled">{t("settings.panel.notifications.disabled")}</option></select></Field>
      </div>
      <SettingsGroup title={t("settings.panel.notifications.monthlyTitle")}>
        <Toggle name="monthlyReportEnabled" title={t("settings.panel.notifications.monthlyToggle")} description={t("settings.panel.notifications.monthlyHint")} defaultChecked={company.monthlyReportEnabled} />
      </SettingsGroup>
      <Field label={t("settings.panel.notifications.monthlyEmail")} id="monthlyReportEmail"><input id="monthlyReportEmail" name="monthlyReportEmail" type="email" defaultValue={company.monthlyReportEmail ?? ""} placeholder={t("settings.panel.notifications.monthlyEmailPlaceholder")} className={inputClass} /></Field>
    </Advanced>
  </div>;
}

function SecurityForm({ company }: { company: CompanySettings }) {
  const { formatDateTime } = useFormatters();
  const t = useT();
  const { data: overview } = useSecurityOverview();
  const changePasswordMutation = useChangePassword();
  const deleteSessionMutation = useDeleteSession();
  const revokeOthersMutation = useRevokeOtherSessions();
  const busy = changePasswordMutation.isPending || deleteSessionMutation.isPending || revokeOthersMutation.isPending;
  const sessions = overview?.sessions ?? [];
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [feedback, setFeedback] = useState("");
  async function changePassword() {
    if (newPassword.length < 8) return setFeedback(t("settings.panel.security.passwordMin"));
    if (newPassword !== confirmation) return setFeedback(t("settings.panel.security.passwordMismatch"));
    try { setFeedback(""); await changePasswordMutation.mutateAsync({ currentPassword, newPassword }); setCurrentPassword(""); setNewPassword(""); setConfirmation(""); setFeedback(t("settings.panel.security.passwordChangedHint")); }
    catch (cause) { setFeedback(cause instanceof Error ? cause.message : t("settings.panel.security.passwordFailed")); }
  }
  async function revokeSession(id: string) {
    try { await deleteSessionMutation.mutateAsync({ id }); setFeedback(t("settings.panel.security.sessionEndedHint")); }
    catch (cause) { setFeedback(cause instanceof Error ? cause.message : t("settings.panel.security.endFailed")); }
  }
  async function revokeOthers() {
    try { const result = await revokeOthersMutation.mutateAsync(); setFeedback(t("settings.panel.security.endOthersDone", { count: result.revoked })); }
    catch (cause) { setFeedback(cause instanceof Error ? cause.message : t("settings.panel.security.endOthersFailed")); }
  }
  return <div className="space-y-5">
    <SettingsGroup title={t("settings.panel.security.confirmations")}>
      <Toggle name="requirePasswordForRecords" title={t("settings.panel.security.recordsTitle")} description={t("settings.panel.security.recordsHint")} defaultChecked={company.requirePasswordForRecords} />
      <Toggle name="requirePasswordForSaleReturns" title={t("settings.panel.security.returnsTitle")} description={t("settings.panel.security.returnsHint")} defaultChecked={company.requirePasswordForSaleReturns} />
    </SettingsGroup>
    <Advanced title="Avançado" summary="Tempo de sessão e bloqueio de login — padrão seguro, raramente precisa mudar">
      <div className="grid gap-4 sm:grid-cols-2"><Field label={t("settings.panel.security.sessionTimeout")} id="sessionTimeout"><input id="sessionTimeout" name="sessionTimeout" type="number" min={5} max={480} step={5} defaultValue={company.sessionTimeout} className={inputClass} /></Field><Field label={t("settings.panel.security.lockoutAttempts")} id="loginAttempts"><input id="loginAttempts" name="loginAttempts" type="number" min={3} max={10} defaultValue={company.loginAttempts} className={inputClass} /></Field></div>
      <p className="text-xs leading-5 text-slate-500">{t("settings.panel.security.policyNote")}</p>
    </Advanced>

    <section className="rounded-xl border border-slate-200 p-4"><div className="flex items-center gap-2"><KeyRound className="size-4 text-orange-600" /><h3 className="text-xs font-bold text-slate-800">{t("settings.panel.security.passwordTitle")}</h3></div><div className="mt-4 grid gap-4 sm:grid-cols-3"><Field label={t("settings.panel.security.currentPassword")} id="currentPassword"><input id="currentPassword" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} /></Field><Field label={t("settings.panel.security.newPasswordLabel")} id="newPassword"><input id="newPassword" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} /></Field><Field label={t("settings.panel.security.confirmPassword")} id="passwordConfirmation"><input id="passwordConfirmation" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} /></Field></div><button type="button" disabled={busy || !currentPassword || !newPassword} onClick={() => void changePassword()} className="mt-3 h-10 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white disabled:opacity-50">{t("settings.panel.security.passwordAction")}</button></section>
    <section className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Monitor className="size-4 text-orange-600" /><div><h3 className="text-xs font-bold text-slate-800">{t("settings.panel.security.sessions")}</h3><p className="text-[10px] text-slate-400">{t("settings.panel.security.sessionsHint")}</p></div></div><button type="button" disabled={busy || sessions.length < 2} onClick={() => void revokeOthers()} className="h-9 rounded-xl border border-slate-200 px-3 text-[10px] font-bold text-slate-600 disabled:opacity-40">{t("settings.panel.security.endOthers")}</button></div><div className="mt-3 divide-y divide-slate-100">{sessions.map((session) => <div key={session.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-slate-700">{session.deviceName || session.userAgent || t("settings.panel.security.unknownBrowser")}</p><p className="mt-1 text-[10px] text-slate-400">{session.ipAddress || t("settings.panel.security.unknownIp")} · início {formatDateTime(session.createdAt)} · expira {formatDateTime(session.expiresAt)}</p></div>{session.current ? <span className="rounded-full bg-green-50 px-2 py-1 text-[9px] font-bold text-green-700">{t("settings.panel.security.currentSession")}</span> : <button type="button" disabled={busy} onClick={() => void revokeSession(session.id)} className="text-[10px] font-bold text-red-600">{t("settings.panel.security.end")}</button>}</div>)}</div></section>
    {feedback && <div role="status" className="rounded-xl border border-yellow-200 bg-yellow-50 p-3 text-[10px] font-semibold text-yellow-800">{feedback}</div>}
  </div>;
}
// Sanfona padrão das Configurações: o raro/padrão fica recolhido com
// resumo no cabeçalho; os campos continuam no formulário e salvam igual.
function Advanced({ title, summary, children }: { title: string; summary?: string; children: ReactNode }) {
  return <details className="group rounded-xl border border-slate-200">
    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
      <span><span className="block text-sm font-bold text-slate-800">{title}</span>{summary && <span className="text-xs text-slate-500">{summary}</span>}</span>
      <span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span>
    </summary>
    <div className="space-y-4 border-t border-slate-100 px-4 py-4">{children}</div>
  </details>;
}
function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return <section className="space-y-4">
    <div><h3 className="text-sm font-extrabold text-slate-900">{title}</h3>{hint && <p className="mt-0.5 text-xs leading-5 text-slate-500">{hint}</p>}</div>
    {children}
  </section>;
}

const inputClass = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base text-slate-950 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-slate-50 disabled:text-slate-400";
function Field({ label, id, children, className = "" }: { label: string; id: string; children: ReactNode; className?: string }) { return <div className={className}><label htmlFor={id} className="mb-1.5 block text-xs font-bold text-slate-700">{label}</label>{children}</div>; }
function SettingsGroup({ title, children }: { title: string; children: ReactNode }) { return <fieldset className="overflow-hidden rounded-xl border border-slate-200"><legend className="sr-only">{title}</legend><div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">{title}</div><div className="divide-y divide-slate-100">{children}</div></fieldset>; }
function Toggle({ name, title, description, defaultChecked }: { name: string; title: string; description: string; defaultChecked: boolean }) { return <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3"><span><span className="block text-xs font-bold text-slate-700">{title}</span><span className="text-[10px] text-slate-400">{description}</span></span><span className="relative shrink-0"><input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" /><span className="block h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-orange-600" /><span className="absolute left-1 top-1 size-4 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" /></span></label>; }
function Alert({ tone, children }: { tone: "error" | "success"; children: ReactNode }) { return <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${tone === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-green-200 bg-green-50 text-green-700"}`}>{children}</div>; }

/** Campo de cor com seletor visual + hex + limpar (vazio = usar a cor do tema). */
