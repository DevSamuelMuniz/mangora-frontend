"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  Check,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  X,
} from "lucide-react";

import { useFormatters, useLocale, useT } from "@/i18n/provider";
import { useEmployees } from "@/features/employees/hooks/useEmployees";
import {
  useCreateScheduledOrder,
  useScheduledAgenda,
  useScheduledOrderChecklist,
  useScheduledOrderStatus,
  useUpdateScheduledOrder,
} from "@/features/scheduled-orders/hooks/useScheduledOrders";
import { useCompanySettings, useSaveCompanySettings } from "@/features/settings/hooks/useSettings";
import { ticketFromScheduledOrder } from "@/lib/kitchen-ticket";
import {
  SCHEDULED_ORDER_STATUSES,
  capacityPercent,
  nextScheduledOrderStatus,
  scheduledBalance,
  scheduledDayKey,
  scheduledItemsLabel,
  scheduledRange,
  whatsappTemplate,
  whatsappUrl,
  type ScheduledRangeKey,
  type WhatsappTemplateKey,
} from "@/lib/scheduled-orders";
import { normalizeSegment, scheduledOrdersLabel } from "@/lib/segments";
import { resolvePlanFeatures } from "@/lib/plan-features";
import { useKitchenTicketPrinter } from "@/components/printing/KitchenTicket";
import { useToast } from "@/components/ui/toast";
import ScheduledOrderForm from "@/components/scheduled-orders/ScheduledOrderForm";
import ScheduledOrderItemsSummary from "./ScheduledOrderItemsSummary";
import ModalDialog from "@/components/ui/ModalDialog";
import PublicQuoteAnswers from "@/components/public-order/PublicQuoteAnswers";
import {quoteHasReviewablePrice} from "@/lib/public-order-questions";
import { isPublicOrderSource } from "@/lib/public-order";
import type { KitchenPrintFormat } from "@/types/settings";
import type {
  ScheduledOrder,
  ScheduledOrderInput,
  ScheduledOrderStatus,
} from "@/types/scheduled-order";

const statusStyles: Record<ScheduledOrderStatus, string> = {
  QUOTE: "bg-slate-100 text-slate-700",
  CONFIRMED: "bg-sky-50 text-sky-800",
  IN_PRODUCTION: "bg-amber-50 text-amber-800",
  READY: "bg-emerald-50 text-emerald-800",
  DELIVERED: "bg-emerald-600 text-white",
  CANCELLED: "bg-red-50 text-red-700",
};

/**
 * Agenda de encomendas/pedidos programados (módulo geral, todos os
 * segmentos): hoje/amanhã/semana agrupado por dia, capacidade do dia,
 * status, checklist, sinal/restante, comanda 80mm/A4 e WhatsApp manual.
 */
export default function ScheduledOrdersBoard() {
  const t = useT();
  const locale = useLocale();
  const { formatCurrency, formatDateLong, formatTime } = useFormatters();
  const toast = useToast();
  const printer = useKitchenTicketPrinter();

  const [rangeKey, setRangeKey] = useState<ScheduledRangeKey>("week");
  const [statusFilter, setStatusFilter] = useState<ScheduledOrderStatus | "ALL">("ALL");
  const [formOrder, setFormOrder] = useState<ScheduledOrder | null | undefined>(undefined);
  const [whatsappOrder, setWhatsappOrder] = useState<ScheduledOrder | null>(null);
  const [cancelOrder, setCancelOrder] = useState<ScheduledOrder | null>(null);
  const [cancelError, setCancelError] = useState("");
  const [quoteReview,setQuoteReview]=useState<ScheduledOrder|null>(null);
  const [quoteReviewError,setQuoteReviewError]=useState("");
  const [capacityDraft, setCapacityDraft] = useState<string | null>(null);

  const range = useMemo(() => scheduledRange(rangeKey), [rangeKey]);
  const { data: agenda, isLoading, error } = useScheduledAgenda(range.from, range.to);
  const { data: company } = useCompanySettings();
  const { data: employees } = useEmployees();
  const saveSettings = useSaveCompanySettings();
  const createOrder = useCreateScheduledOrder();
  const updateOrder = useUpdateScheduledOrder();
  const changeStatus = useScheduledOrderStatus();
  const changeChecklist = useScheduledOrderChecklist();

  const segment = normalizeSegment(company?.presetSegment ?? company?.segment);
  // WhatsApp só Business+: sem entitlement o botão vira cadeado (telefone do
  // cliente continua visível como dado; encomenda interna não quebra).
  const whatsappLocked = resolvePlanFeatures(company)?.whatsapp === false;
  const title = scheduledOrdersLabel(segment, locale);
  const autoPrint = company?.scheduledOrderAutoPrint ?? true;
  const printFormat: KitchenPrintFormat = company?.scheduledOrderPrintFormat ?? "THERMAL_80";
  const showBalance = Boolean(company?.scheduledOrderShowBalance);
  const capacity = agenda?.capacity ?? company?.scheduledOrderDailyCapacity ?? null;
  const busy =
    createOrder.isPending || updateOrder.isPending || changeStatus.isPending ||
    changeChecklist.isPending || saveSettings.isPending;

  const employeeName = (id: string | null | undefined) =>
    id
      ? (employees ?? []).find((employee) => employee.id === id || employee.userId === id)?.name
      : undefined;

  const days = useMemo(() => {
    const source = Array.isArray(agenda?.days) ? agenda.days : [];
    return source
      .map((day) => ({
        ...day,
        orders: (Array.isArray(day.orders) ? day.orders : [])
          .filter((order) => statusFilter === "ALL" || order.status === statusFilter)
          .sort(
            (a, b) =>
              new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime(),
          ),
      }))
      .filter((day) => day.orders.length > 0 || statusFilter === "ALL");
  }, [agenda, statusFilter]);
  const visibleCount = days.reduce((sum, day) => sum + day.orders.length, 0);

  function fail(cause: unknown) {
    toast.error(cause instanceof Error ? cause.message : t("scheduledOrders.saveError"));
  }

  function ticketFor(order: ScheduledOrder) {
    return ticketFromScheduledOrder(order, {
      showBalance,
      balanceLabel: formatCurrency(scheduledBalance(order.total, order.depositPaid)),
    });
  }

  async function maybeAutoPrint(order: ScheduledOrder) {
    if (autoPrint && order.status === "CONFIRMED") {
      await printer.autoPrint(ticketFor(order), printFormat);
    }
  }

  async function handleSubmit(payload: ScheduledOrderInput) {
    try {
      if (formOrder) {
        const updated = await updateOrder.mutateAsync({ id: formOrder.id, payload });
        toast.success(t("scheduledOrders.updated"));
        setFormOrder(undefined);
        await maybeAutoPrint(updated);
      } else {
        const created = await createOrder.mutateAsync(payload);
        toast.success(t("scheduledOrders.created"));
        if (created.capacityWarning) toast.error(t("scheduledOrders.capacityWarning"));
        setFormOrder(undefined);
        await maybeAutoPrint(created);
      }
    } catch (cause) {
      fail(cause);
    }
  }

  async function handleStatus(order: ScheduledOrder, status: ScheduledOrderStatus, reviewed=false) {
    if(status==="CONFIRMED"&&order.status==="QUOTE"&&(order.needsHumanConversation||order.priceReviewPending)&&!reviewed){
      if(!quoteHasReviewablePrice(order)){setFormOrder(order);return;}
      setQuoteReviewError("");setQuoteReview(order);return;
    }
    if (status === "CANCELLED") {
      setCancelError("");
      setCancelOrder(order);
      return;
    }
    try {
      const updated = await changeStatus.mutateAsync({ id: order.id, status });
      toast.success(t("scheduledOrders.statusChanged"));
      if(reviewed)setQuoteReview(null);
      await maybeAutoPrint(updated);
    } catch (cause) {
      if(reviewed)setQuoteReviewError(cause instanceof Error?cause.message:t("scheduledOrders.saveError"));else fail(cause);
    }
  }

  async function confirmCancel() {
    if (!cancelOrder || changeStatus.isPending) return;
    setCancelError("");
    try {
      await changeStatus.mutateAsync({ id: cancelOrder.id, status: "CANCELLED" });
      toast.success(t("scheduledOrders.statusChanged"));
      setCancelOrder(null);
    } catch (cause) {
      setCancelError(cause instanceof Error ? cause.message : t("scheduledOrders.saveError"));
    }
  }

  async function handleChecklist(order: ScheduledOrder, index: number, patch: { done?: boolean; assigneeId?: string | null }) {
    try {
      await changeChecklist.mutateAsync({
        id: order.id,
        checklist: (Array.isArray(order.checklist) ? order.checklist : []).map((item, i) => (i === index ? { ...item, ...patch } : item)),
      });
    } catch (cause) {
      fail(cause);
    }
  }

  async function handleAddChecklist(order: ScheduledOrder, label: string) {
    if (!label.trim()) return;
    try {
      await changeChecklist.mutateAsync({
        id: order.id,
        checklist: [
          ...(Array.isArray(order.checklist) ? order.checklist : []),
          { id: `tmp-${(Array.isArray(order.checklist) ? order.checklist : []).length}-${label.trim().toLowerCase().replace(/\s+/g, "-")}`, label: label.trim(), done: false, assigneeId: order.assigneeId ?? null },
        ],
      });
      toast.success(t("scheduledOrders.checklistUpdated"));
    } catch (cause) {
      fail(cause);
    }
  }

  async function savePrintSettings(patch: Record<string, unknown>) {
    try {
      await saveSettings.mutateAsync(patch);
      toast.success(t("scheduledOrders.settingsSaved"));
    } catch (cause) {
      fail(cause);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-slate-950">
            <CalendarClock className="size-6 text-orange-600" /> {title}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-500">{t("scheduledOrders.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => setFormOrder(null)}
          className="flex h-11 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-black text-white shadow-sm hover:bg-orange-700"
        >
          <Plus className="size-4" /> {t("scheduledOrders.new")}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {t("scheduledOrders.loadError")} {error.message}
        </p>
      )}

      <details className="group mt-5 rounded-2xl border border-slate-200 bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 font-bold text-slate-950 focus-visible:outline-2 focus-visible:outline-orange-600 sm:px-5">
          <span className="flex items-center gap-2"><Printer className="size-4 text-orange-600" aria-hidden />{t("scheduledOrders.settingsTitle")}</span>
          <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t border-slate-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mt-1 max-w-xl text-xs text-slate-500">{t("scheduledOrders.settingsBody")}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoPrint}
            disabled={busy || !company}
            onClick={() => void savePrintSettings({ scheduledOrderAutoPrint: !autoPrint })}
            className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-black transition disabled:opacity-50 ${
              autoPrint
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t("scheduledOrders.autoPrint")}: {autoPrint ? t("scheduledOrders.on") : t("scheduledOrders.off")}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="flex gap-2" role="group" aria-label={t("scheduledOrders.settingsTitle")}>
            {(
              [
                ["THERMAL_80", t("scheduledOrders.paper80"), t("scheduledOrders.paper80Hint")],
                ["A4", t("scheduledOrders.paperA4"), t("scheduledOrders.paperA4Hint")],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                aria-pressed={printFormat === value}
                disabled={busy || !company}
                onClick={() => void savePrintSettings({ scheduledOrderPrintFormat: value })}
                className={`rounded-xl border px-3 py-2 text-left transition disabled:opacity-50 ${
                  printFormat === value ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <span className="block text-xs font-black text-slate-900">{label}</span>
                <span className="block text-[10px] text-slate-500">{hint}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showBalance}
            disabled={busy || !company}
            onClick={() => void savePrintSettings({ scheduledOrderShowBalance: !showBalance })}
            className={`h-11 rounded-xl px-4 text-sm font-black transition disabled:opacity-50 ${
              showBalance
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t("scheduledOrders.showBalance")}: {showBalance ? t("scheduledOrders.on") : t("scheduledOrders.off")}
          </button>
          <label className="text-xs font-bold text-slate-700">
            {t("scheduledOrders.dailyCapacity")}
            <span className="mt-1 flex gap-2">
              <input
                inputMode="numeric"
                className="h-11 w-28 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-orange-500"
                value={capacityDraft ?? (company?.scheduledOrderDailyCapacity ?? "")}
                onChange={(event) => setCapacityDraft(event.target.value)}
              />
              <button
                type="button"
                disabled={busy || !company || capacityDraft === null}
                onClick={() => {
                  const value = capacityDraft?.trim() ? Number(capacityDraft) : null;
                  void savePrintSettings({
                    scheduledOrderDailyCapacity:
                      value != null && Number.isInteger(value) && value > 0 ? value : null,
                  }).then(() => setCapacityDraft(null));
                }}
                className="h-11 rounded-xl border border-slate-200 px-3 text-sm font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t("scheduledOrders.dailyCapacitySave")}
              </button>
            </span>
          </label>
        </div>
        </div>
      </details>


      {formOrder !== undefined && (
        <ScheduledOrderForm
          key={formOrder?.id ?? "new"}
          initial={formOrder}
          busy={busy}
          onCancel={() => setFormOrder(undefined)}
          onSubmit={handleSubmit}
        />
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <div className="flex gap-2" role="tablist" aria-label={title}>
          {(
            [
              ["today", t("scheduledOrders.today")],
              ["tomorrow", t("scheduledOrders.tomorrow")],
              ["week", t("scheduledOrders.week")],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={rangeKey === value}
              onClick={() => setRangeKey(value)}
              className={`h-10 rounded-xl px-4 text-sm font-black transition ${
                rangeKey === value
                  ? "bg-orange-600 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <select
          aria-label={t("scheduledOrders.allStatuses")}
          className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as ScheduledOrderStatus | "ALL")}
        >
          <option value="ALL">{t("scheduledOrders.allStatuses")}</option>
          {SCHEDULED_ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`scheduledOrders.status.${status}`)}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm font-semibold text-slate-500">…</p>
      ) : visibleCount === 0 ? (
        <section className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <CalendarClock className="mx-auto size-10 text-orange-500" />
          <h2 className="mt-3 text-lg font-black text-slate-950">{t("scheduledOrders.emptyTitle")}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{t("scheduledOrders.emptyBody")}</p>
          <button
            type="button"
            onClick={() => setFormOrder(null)}
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-black text-white hover:bg-orange-700"
          >
            <Plus className="size-4" /> {t("scheduledOrders.new")}
          </button>
        </section>
      ) : (
        <div className="mt-5 space-y-6">
          {days.map((day) => {
            const percent = capacityPercent(day.count, capacity);
            const dayDate = new Date(`${scheduledDayKey(day.date) || day.date}T12:00:00`);
            return (
              <section key={day.date} aria-label={formatDateLong(dayDate)}>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-base font-black capitalize text-slate-950">
                    {formatDateLong(dayDate)}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                    {t("scheduledOrders.countDay", { count: day.count })}
                  </span>
                  {day.overloaded && (
                    <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-black text-white">
                      {t("scheduledOrders.full")}
                    </span>
                  )}
                  {percent !== null && capacity !== null && (
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-500">
                      <span className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                        <span
                          className={`block h-full ${day.overloaded ? "bg-red-600" : "bg-emerald-500"}`}
                          style={{ width: `${percent}%` }}
                        />
                      </span>
                      {t("scheduledOrders.capacity", { count: day.count, capacity })}
                    </span>
                  )}
                </div>
                {day.overloaded && (
                  <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                    {t("scheduledOrders.capacityWarning")}
                  </p>
                )}
                <div className={day.orders.length === 1 ? "mt-3 max-w-3xl" : "mt-3 grid gap-4 lg:grid-cols-2"}>
                  {day.orders.map((order) => {
                    const next = nextScheduledOrderStatus(order.status);
                    const balance = scheduledBalance(order.total, order.depositPaid);
                    const publicPending = isPublicOrderSource(order) && order.status === "QUOTE";
                    const checklist = Array.isArray(order.checklist) ? order.checklist : [];
                    return (
                      <article
                        key={order.id}
                        className={`min-w-0 rounded-2xl border bg-white p-4 sm:p-5 ${publicPending ? "border-amber-300" : "border-slate-200"}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-2xl font-black leading-none tabular-nums text-slate-950 sm:text-3xl">
                              {formatTime(order.scheduledFor)}
                            </p>
                            <p className="mt-2 break-words text-base font-extrabold text-slate-950">
                              {order.customerName}
                            </p>
                            <p className="text-xs font-semibold text-slate-500">
                              #{order.code} ·{" "}
                              {t(
                                order.fulfillment === "DELIVERY"
                                  ? "scheduledOrders.delivery"
                                  : order.fulfillment === "ON_SITE" ? "publicOrder.details.onSite" : "scheduledOrders.pickup",
                              )}
                            </p>
                          </div>
                          <span className="flex flex-wrap justify-end gap-1.5">
                            {order.needsHumanConversation && (
                              <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-800">
                                {t("scheduledOrders.needsHuman")}
                              </span>
                            )}
                            <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${publicPending ? "bg-amber-100 text-amber-900" : statusStyles[order.status]}`}>
                              {t(publicPending ? "scheduledOrders.publicPending" : `scheduledOrders.status.${order.status}`)}
                            </span>
                          </span>
                        </div>

                        <p className="mt-3 line-clamp-2 break-words text-sm font-semibold leading-5 text-slate-700">
                          {scheduledItemsLabel(order.items) || t("scheduledOrders.noItemsProvided")}
                        </p>
                        {publicPending && (
                          <PublicQuoteAnswers order={order} questions={company?.publicOrderConfig?.questions}/>
                        )}

                        <div className={`mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl px-3 py-2.5 ${balance > 0 || order.total <= 0 ? "bg-amber-50" : "bg-emerald-50"}`}>
                          <span className={`text-xs font-black uppercase tracking-wide ${balance > 0 || order.total <= 0 ? "text-amber-800" : "text-emerald-800"}`}>
                            {balance > 0 || order.total <= 0 ? t("scheduledOrders.balance") : t("scheduledOrders.paidInFull")}
                          </span>
                          <span className={`text-xl font-black tabular-nums ${balance > 0 || order.total <= 0 ? "text-amber-900" : "text-emerald-800"}`}>
                            {formatCurrency(balance)}
                          </span>
                          <span className="w-full text-[11px] font-semibold tabular-nums text-slate-500">
                            {t("scheduledOrders.totalLabel", { value: formatCurrency(order.total) })}
                            {" · "}
                            {t("scheduledOrders.depositLabel", { value: formatCurrency(order.depositPaid) })}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {isPublicOrderSource(order) && order.status === "QUOTE" && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleStatus(order, "CONFIRMED")}
                                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
                              >
                                <Check className="size-4" />
                                {t((order.needsHumanConversation||order.priceReviewPending)?(quoteHasReviewablePrice(order)?"publicOrder.quote.reviewAction":"publicOrder.quote.editPrice"):"scheduledOrders.approvePublic")}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleStatus(order, "CANCELLED")}
                                className="h-11 rounded-xl border border-red-200 px-3 text-sm font-black text-red-600 hover:bg-red-50 disabled:opacity-50"
                              >
                                {t("scheduledOrders.refusePublic")}
                              </button>
                            </>
                          )}
                          {next && !(isPublicOrderSource(order) && order.status === "QUOTE") && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleStatus(order, next)}
                              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
                            >
                              <Check className="size-4" />
                              {t("scheduledOrders.advance", {
                                status: t(`scheduledOrders.status.${next}`),
                              })}
                            </button>
                          )}
                          {order.customerPhone && (whatsappLocked ? (
                            <a
                              href="/assinatura"
                              title={t("scheduledOrders.whatsappPlanLockedHint")}
                              className="flex h-11 items-center gap-2 rounded-xl bg-slate-100 px-3 text-sm font-black text-slate-600 hover:bg-slate-200"
                            >
                              <Lock className="size-4" /> {t("scheduledOrders.whatsappPlanLocked")}
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setWhatsappOrder(order)}
                              className="flex h-11 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-black text-emerald-800 hover:bg-emerald-100"
                            >
                              <MessageCircle className="size-4" /> {t("scheduledOrders.whatsapp")}
                            </button>
                          ))}
                          <details className="relative ml-auto">
                            <summary
                              aria-label={t("common.actions.more")}
                              className="flex h-11 cursor-pointer list-none items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-black text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600"
                            >
                              <MoreHorizontal className="size-4" aria-hidden /> {t("common.actions.more")}
                            </summary>
                            <div className="absolute right-0 z-20 mt-1 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                              <button
                                type="button"
                                onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); setFormOrder(order); }}
                                className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Pencil className="size-4" /> {t("scheduledOrders.editAction")}
                              </button>
                              <button
                                type="button"
                                onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void printer.print([ticketFor(order)], printFormat); }}
                                className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Printer className="size-4" /> {t("scheduledOrders.reprint")}
                              </button>
                              {!publicPending && order.status !== "CANCELLED" && order.status !== "DELIVERED" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void handleStatus(order, "CANCELLED"); }}
                                  className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                >
                                  {t("scheduledOrders.cancel")}
                                </button>
                              )}
                            </div>
                          </details>
                        </div>

                        <details className="group mt-3 rounded-xl border border-slate-200 bg-white">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 focus-visible:outline-2 focus-visible:outline-orange-600">
                            <span>{t("scheduledOrders.details")}</span>
                            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                          </summary>
                          <div className="border-t border-slate-200 p-3">
                            {(order.customerPhone || order.deliveryAddress || employeeName(order.assigneeId) || isPublicOrderSource(order)) && (
                              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                                {order.customerPhone && (
                                  <div>
                                    <dt className="text-xs font-bold text-slate-500">{t("scheduledOrders.phone")}</dt>
                                    <dd className="font-semibold text-slate-800">{order.customerPhone}</dd>
                                  </div>
                                )}
                                {order.fulfillment === "DELIVERY" && order.deliveryAddress && (
                                  <div>
                                    <dt className="text-xs font-bold text-slate-500">{t("scheduledOrders.address")}</dt>
                                    <dd className="break-words font-semibold text-slate-800">{order.deliveryAddress}</dd>
                                  </div>
                                )}
                                {employeeName(order.assigneeId) && (
                                  <div>
                                    <dt className="text-xs font-bold text-slate-500">{t("scheduledOrders.assignee")}</dt>
                                    <dd className="font-semibold text-slate-800">{employeeName(order.assigneeId)}</dd>
                                  </div>
                                )}
                                {isPublicOrderSource(order) && (
                                  <div className="flex items-end">
                                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700">
                                      {t("scheduledOrders.publicOrigin")}
                                    </span>
                                  </div>
                                )}
                              </dl>
                            )}
                            <ScheduledOrderItemsSummary items={order.items} />
                            {!publicPending && (
                              <PublicQuoteAnswers order={order} questions={company?.publicOrderConfig?.questions}/>
                            )}
                            {order.notes && (
                              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
                                <p className="mb-1 font-extrabold">{t("scheduledOrders.notes")}</p>
                                <p className="whitespace-pre-wrap break-words">{order.notes}</p>
                              </div>
                            )}
                            <dl className="mt-3 grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                              {[
                                [t("scheduledOrders.total"), formatCurrency(order.total), "text-slate-950"],
                                [t("scheduledOrders.deposit"), formatCurrency(order.depositPaid), "text-sky-800"],
                                [t("scheduledOrders.balance"), formatCurrency(balance), "text-emerald-800"],
                              ].map(([label, value, tone]) => (
                                <div key={label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3">
                                  <dt className="text-xs font-bold text-slate-600">{label}</dt>
                                  <dd className={`mt-1 break-words text-base font-black tabular-nums ${tone}`}>{value}</dd>
                                </div>
                              ))}
                            </dl>
                            <details className="group mt-3 rounded-xl border border-slate-200 bg-white">
                          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 focus-visible:outline-2 focus-visible:outline-orange-600">
                            <span>{t("scheduledOrders.checklist")} <span className="ml-1 tabular-nums text-slate-500">{checklist.filter((item) => item.done).length}/{checklist.length}</span></span>
                            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                          </summary>
                          <div className="border-t border-slate-200 p-3">
                          {checklist.length === 0 ? (
                            <p className="mt-1 text-xs font-semibold text-slate-400">
                              {t("scheduledOrders.checklistEmpty")}
                            </p>
                          ) : (
                            <ul className="mt-2 space-y-2">
                              {checklist.map((item, index) => (
                                <li key={item.id} className="flex min-w-0 flex-wrap items-center gap-2">
                                  <label className="flex flex-1 items-center gap-2 text-sm font-semibold text-slate-800">
                                    <input
                                      type="checkbox"
                                      checked={item.done}
                                      disabled={busy}
                                      onChange={(event) =>
                                        void handleChecklist(order, index, { done: event.target.checked })
                                      }
                                      className="size-4 accent-emerald-600"
                                    />
                                    <span className={item.done ? "text-slate-400 line-through" : ""}>
                                      {item.label}
                                    </span>
                                  </label>
                                  <select
                                    aria-label={t("scheduledOrders.assignee")}
                                    className="min-h-10 max-w-full rounded-lg border border-slate-200 px-2 text-xs font-bold text-slate-700"
                                    value={item.assigneeId ?? ""}
                                    disabled={busy}
                                    onChange={(event) =>
                                      void handleChecklist(order, index, {
                                        assigneeId: event.target.value || null,
                                      })
                                    }
                                  >
                                    <option value="">{t("scheduledOrders.noAssignee")}</option>
                                    {(employees ?? [])
                                      .filter((employee) => employee.active)
                                      .map((employee) => (
                                        <option key={employee.id} value={employee.id}>
                                          {employee.name}
                                        </option>
                                      ))}
                                  </select>
                                </li>
                              ))}
                            </ul>
                          )}
                          <ChecklistAdder
                            placeholder={t("scheduledOrders.checklistAdd")}
                            buttonLabel={t("scheduledOrders.checklistAddButton")}
                            disabled={busy}
                            onAdd={(label) => void handleAddChecklist(order, label)}
                          />
                          </div>
                        </details>
                          </div>
                        </details>
                      </article>

                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {quoteReview&&<ModalDialog title={t("publicOrder.quote.reviewAction")} busy={changeStatus.isPending} onClose={()=>setQuoteReview(null)}>
        <p className="font-black text-slate-950">{quoteReview.customerName} · {quoteReview.code}</p>
        <p className="mt-2 text-sm leading-6 text-slate-700">{t("publicOrder.quote.reviewConfirm")}</p>
        <p className="mt-2 text-xl font-black text-slate-950">{formatCurrency(quoteReview.total)}</p>
        {quoteReviewError&&<p role="alert" className="mt-2 text-sm font-bold text-red-700">{quoteReviewError}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" disabled={changeStatus.isPending} onClick={()=>setQuoteReview(null)} className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-bold">{t("common.actions.cancel")}</button><button type="button" disabled={changeStatus.isPending||!quoteHasReviewablePrice(quoteReview)} onClick={()=>void handleStatus(quoteReview,"CONFIRMED",true)} className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white disabled:opacity-50">{t("publicOrder.quote.reviewApprove")}</button></div>
      </ModalDialog>}
      {cancelOrder && (
        <ModalDialog title={t(isPublicOrderSource(cancelOrder) && cancelOrder.status === "QUOTE" ? "scheduledOrders.refusePublic" : "scheduledOrders.cancel")} busy={changeStatus.isPending} onClose={() => setCancelOrder(null)}>
          <p className="text-sm font-bold text-slate-950">#{cancelOrder.code} · {cancelOrder.customerName}</p>
          <p className="text-sm leading-6 text-slate-700">{t("scheduledOrders.cancelConfirm")}</p>
          {cancelError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{cancelError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={changeStatus.isPending} onClick={() => setCancelOrder(null)} className="min-h-11 cursor-pointer rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 focus-visible:outline-2 focus-visible:outline-orange-600">{t("scheduledOrders.close")}</button>
            <button type="button" disabled={changeStatus.isPending} aria-busy={changeStatus.isPending} onClick={() => void confirmCancel()} className="min-h-11 cursor-pointer rounded-xl bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50">{t(isPublicOrderSource(cancelOrder) && cancelOrder.status === "QUOTE" ? "scheduledOrders.refusePublic" : "scheduledOrders.cancel")}</button>
          </div>
        </ModalDialog>
      )}
      {whatsappOrder && (
        <WhatsappModal
          order={whatsappOrder}
          storeName={company?.tradeName}
          onClose={() => setWhatsappOrder(null)}
        />
      )}
      {printer.printArea}
    </div>
  );
}

function ChecklistAdder({
  placeholder,
  buttonLabel,
  disabled,
  onAdd,
}: {
  placeholder: string;
  buttonLabel: string;
  disabled: boolean;
  onAdd: (label: string) => void;
}) {
  const [value, setValue] = useState("");
  return (
    <div className="mt-2 flex gap-2">
      <input
        className="h-9 flex-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-orange-500"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            onAdd(value);
            setValue("");
          }
        }}
      />
      <button
        type="button"
        disabled={disabled || !value.trim()}
        onClick={() => {
          onAdd(value);
          setValue("");
        }}
        className="h-9 rounded-xl border border-slate-200 px-3 text-xs font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {buttonLabel}
      </button>
    </div>
  );
}

/** Mensagem pronta EDITÁVEL; abrir o WhatsApp é manual (wa.me), sem automação. */
function WhatsappModal({
  order,
  storeName,
  onClose,
}: {
  order: ScheduledOrder;
  storeName?: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const { formatCurrency, formatDate, formatTime } = useFormatters();
  const data = {
    customerName: order.customerName,
    storeName,
    whenLabel: `${formatDate(order.scheduledFor)} ${formatTime(order.scheduledFor)}`,
    fulfillment: order.fulfillment,
    totalLabel: formatCurrency(order.total),
    depositLabel: formatCurrency(order.depositPaid),
    balanceLabel: formatCurrency(scheduledBalance(order.total, order.depositPaid)),
    itemsLabel: scheduledItemsLabel(order.items),
  };
  const [template, setTemplate] = useState<WhatsappTemplateKey>(
    order.status === "READY" ? "ready" : "confirmation",
  );
  const [message, setMessage] = useState(() => whatsappTemplate(template, data));
  const url = whatsappUrl(order.customerPhone, message);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={t("scheduledOrders.whatsappTitle")}>
      <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-black text-slate-950">{t("scheduledOrders.whatsappTitle")}</h2>
          <button type="button" onClick={onClose} aria-label={t("scheduledOrders.close")} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-xs font-semibold text-slate-500">{t("scheduledOrders.whatsappHint")}</p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("scheduledOrders.whatsappTitle")}>
          {(
            [
              ["confirmation", t("scheduledOrders.templateConfirmation")],
              ["balance", t("scheduledOrders.templateBalance")],
              ["ready", t("scheduledOrders.templateReady")],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={template === value}
              onClick={() => {
                setTemplate(value);
                setMessage(whatsappTemplate(value, data));
              }}
              className={`h-9 rounded-xl px-3 text-xs font-black transition ${
                template === value
                  ? "bg-emerald-600 text-white"
                  : "border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <textarea
          className="mt-3 min-h-36 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-500"
          value={message}
          aria-label={t("scheduledOrders.whatsappTitle")}
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white hover:bg-emerald-700"
            >
              <MessageCircle className="size-4" /> {t("scheduledOrders.whatsappOpen")}
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-black text-slate-700 hover:bg-slate-50"
          >
            {t("scheduledOrders.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
