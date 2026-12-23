"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Check, ChefHat, ClipboardList, Clock, GripVertical, LoaderCircle, PackageCheck, RefreshCw, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import ModalDialog from "@/components/ui/ModalDialog";
import { useKitchenTicketPrinter } from "@/components/printing/KitchenTicket";
import { ticketFromScheduledOrder } from "@/lib/kitchen-ticket";
import { scheduledBalance } from "@/lib/scheduled-orders";
import type { KitchenPrintFormat } from "@/types/settings";
import { useFormatters, useT } from "@/i18n/provider";
import { useOrders, useOrderStatus } from "@/features/orders/hooks/useOrders";
import { useScheduledOrderList, useScheduledOrderStatus } from "@/features/scheduled-orders/hooks/useScheduledOrders";
import { financialQueryKey } from "@/features/financial/hooks/useFinancialEntries";
import { cardDate, cardKey, cardStage, filterKanbanCards, getKanbanMove, kanbanStages, type KanbanCard, type KanbanMove, type KanbanStage } from "@/lib/order-kanban";
import { formatDeliveryAddress } from "@/lib/order-fulfillment";

const stages = {
  approval: { icon: Clock, accent: "border-t-amber-300", badge: "bg-amber-100 text-amber-900" },
  accepted: { icon: ClipboardList, accent: "border-t-sky-300", badge: "bg-sky-100 text-sky-900" },
  production: { icon: ChefHat, accent: "border-t-orange-400", badge: "bg-orange-100 text-orange-900" },
  ready: { icon: PackageCheck, accent: "border-t-teal-400", badge: "bg-teal-100 text-teal-900" },
  completed: { icon: Check, accent: "border-t-green-400", badge: "bg-green-100 text-green-900" },
};
type PendingMove = { card: KanbanCard; target: KanbanStage; move: KanbanMove };

export default function RestaurantOrderKanban({ scheduledEnabled, posEnabled, canOperate, onOpenList, printing }: { scheduledEnabled: boolean; posEnabled: boolean; canOperate: boolean; onOpenList: (id: string) => void; printing?: { enabled: boolean; format: KitchenPrintFormat; showBalance: boolean } }) {
  const t = useT();
  const { formatCurrency, formatDateTime } = useFormatters();
  const printer = useKitchenTicketPrinter();
  const orders = useOrders(true);
  const scheduled = useScheduledOrderList(scheduledEnabled);
  const orderStatus = useOrderStatus();
  const scheduledStatus = useScheduledOrderStatus();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"all" | KanbanCard["kind"]>("all");
  const [mode, setMode] = useState<"active" | "today" | "all">("active");
  const [dragged, setDragged] = useState<string | null>(null);
  const [hovered, setHovered] = useState<KanbanStage | null>(null);
  const [pending, setPending] = useState<PendingMove | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const cards = useMemo<KanbanCard[]>(() => [
    ...(orders.data ?? []).map(data => ({ kind: "order" as const, data })),
    ...(scheduledEnabled ? (scheduled.data ?? []).map(data => ({ kind: "scheduled" as const, data })) : []),
  ], [orders.data, scheduled.data, scheduledEnabled]);
  const filtered = filterKanbanCards(cards, search, mode, scheduledEnabled ? kind : "all");
  const draggingCard = cards.find(card => cardKey(card) === dragged);
  const details = cards.find(card => cardKey(card) === detailsId);
  const loadError = orders.error || (scheduledEnabled ? scheduled.error : null);
  const isLoading = orders.isLoading || (scheduledEnabled && scheduled.isLoading);
  const isFetching = orders.isFetching || (scheduledEnabled && scheduled.isFetching);
  const stageLabel = (stage: KanbanStage) => t(`orders.kanban.stages.${stage}`);

  async function refresh() {
    await Promise.all([orders.refetch(), ...(scheduledEnabled ? [scheduled.refetch()] : [])]);
  }

  async function performMove(card: KanbanCard, target: KanbanStage, move: KanbanMove) {
    if (!canOperate || busyRef.current || move.kind === "settlement") return;
    busyRef.current = true;
    setBusyId(cardKey(card));
    setError("");
    setNotice("");
    try {
      let confirmedTicket: Parameters<typeof printer.autoPrint>[0] | null = null;
      if (move.kind === "order") {
        const updated = await orderStatus.mutateAsync({ id: card.data.id, status: move.status });
        queryClient.setQueryData<import("@/types/order").Order[]>(["orders"], old => old?.map(item => item.id === updated.id ? updated : item));
      } else {
        const updated = await scheduledStatus.mutateAsync({ id: card.data.id, status: move.status });
        queryClient.setQueryData<import("@/types/scheduled-order").ScheduledOrder[]>(["scheduled-orders", "kanban"], old => old?.map(item => item.id === updated.id ? updated : item));
        void queryClient.invalidateQueries({ queryKey: financialQueryKey });
        if (printing?.enabled && move.status === "CONFIRMED" && updated.status === "CONFIRMED") {
          confirmedTicket = ticketFromScheduledOrder(updated, { showBalance: printing.showBalance, balanceLabel: formatCurrency(scheduledBalance(updated.total, updated.depositPaid)) });
        }
      }
      setPending(null);
      setDetailsId(null);
      setNotice(t("orders.kanban.updated", { code: card.data.code, stage: stageLabel(target) }));
      await refresh();
      if (confirmedTicket && printing) await printer.autoPrint(confirmedTicket, printing.format);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("orders.errors.update"));
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  }

  function requestMove(card: KanbanCard, target: KanbanStage) {
    if (!canOperate || busyRef.current) return;
    const move = getKanbanMove(card, target);
    if (!move) return;
    setError("");
    setDetailsId(null);
    // Approval changes a quote into an accepted order; never skip this step.
    if (move.kind === "settlement" || (move.kind === "scheduled" && move.confirmReceipt)) {
      setPending({ card, target, move });
      return;
    }
    void performMove(card, target, move);
  }

  return <section aria-label={t("orders.kanban.board")} className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-xl font-black text-slate-950 sm:text-2xl">{t("orders.kanban.board")}</h1><p className="mt-1 text-sm text-slate-600">{t("orders.kanban.description")}</p></div>
      <button type="button" onClick={() => void refresh()} disabled={isFetching} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 disabled:opacity-60"><RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />{t("orders.kanban.refresh")}</button>
    </div>
    <div role="group" aria-label={t("orders.kanban.filters")} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <label className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500"/><input type="search" aria-label={t("orders.search.label")} placeholder={t("orders.kanban.search")} value={search} onChange={event => setSearch(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-orange-600"/></label>
      <select aria-label={t("orders.kanban.period")} value={mode} onChange={event => setMode(event.target.value as typeof mode)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"><option value="active">{t("orders.kanban.active")}</option><option value="today">{t("orders.kanban.today")}</option><option value="all">{t("orders.kanban.all")}</option></select>
      {scheduledEnabled && <select aria-label={t("orders.kanban.origin")} value={kind} onChange={event => setKind(event.target.value as typeof kind)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold"><option value="all">{t("orders.kanban.all")}</option><option value="order">{t("orders.kanban.regular")}</option><option value="scheduled">{t("orders.kanban.scheduled")}</option></select>}
    </div>
    {notice && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm font-semibold text-green-800">{notice}</p>}
    {(error || loadError) && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{error || (loadError instanceof Error ? loadError.message : t("orders.loadFailed"))}</p>}
    {isLoading ? <div role="status" className="flex min-h-56 items-center justify-center gap-2 rounded-2xl border bg-white text-sm"><LoaderCircle className="size-5 animate-spin"/>{t("orders.loading")}</div> : <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100/70 p-3">
      <div className="grid min-w-[1100px] grid-cols-5 gap-3 pb-1 lg:min-w-[900px] lg:gap-2">
        {kanbanStages.map(stage => {
          const items = filtered.filter(card => cardStage(card) === stage);
          const style = stages[stage];
          const Icon = style.icon;
          const validTarget = draggingCard && !!getKanbanMove(draggingCard, stage);
          return <section key={stage} aria-label={stageLabel(stage)}
            onDragOver={event => { if (canOperate && !busyId && validTarget) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setHovered(stage); } }}
            onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setHovered(null); }}
            onDrop={event => { event.preventDefault(); setHovered(null); setDragged(null); if (draggingCard && validTarget) requestMove(draggingCard, stage); }}
            className={`min-h-[330px] rounded-xl border border-t-4 p-2.5 transition-colors ${style.accent} ${hovered === stage && validTarget ? "border-orange-400 bg-orange-50 ring-2 ring-orange-400" : "border-slate-200 bg-white/60"}`}>
            <header className="mb-3 flex items-center gap-2"><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${style.badge}`}><Icon className="size-4"/></span><h3 className="min-w-0 flex-1 text-sm font-black leading-tight text-slate-900">{stageLabel(stage)}</h3><span className="rounded-full bg-white px-2 py-1 text-xs font-bold tabular-nums text-slate-700">{items.length}</span></header>
            <div className="space-y-2.5">{items.map(card => {
              const key = cardKey(card);
              const nextStage = kanbanStages.find(next => !!getKanbanMove(card, next));
              const editable = canOperate && !!nextStage && !busyId;
              const lines = card.kind === "order" ? card.data.items.map(item => ({ id: item.id, title: item.productName, quantity: item.quantity })) : card.data.items.map(item => ({ id: item.id, title: [item.description, item.variation].filter(Boolean).join(" · "), quantity: item.quantity }));
              const source = card.kind === "scheduled" ? (card.data.source === "PUBLIC_LINK" || card.data.origin === "PUBLIC_LINK" ? t("orders.kanban.publicLink") : t("orders.kanban.scheduled")) : t(`orders.kanban.fulfillment.${card.data.fulfillment}`);
              return <article key={key} aria-label={card.data.code} draggable={editable}
                onDragStart={event => { if (!editable) { event.preventDefault(); return; } event.dataTransfer.setData("text/plain", key); event.dataTransfer.effectAllowed = "move"; setDragged(key); }}
                onDragEnd={() => { setDragged(null); setHovered(null); }}
                className={`group space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm ${editable ? "cursor-grab active:cursor-grabbing" : ""} ${dragged === key ? "opacity-50" : ""}`}>
                <div className="flex items-start gap-2"><button type="button" onClick={() => { setError(""); setDetailsId(key); }} className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-orange-600"><p className="font-mono text-[11px] font-bold text-orange-700">{card.data.code}</p><p className="break-words text-sm font-black text-slate-950">{card.data.customerName}</p></button>{editable && <GripVertical aria-hidden className="mt-0.5 size-4 shrink-0 text-slate-400"/>}</div>
                <div className="flex flex-wrap items-center gap-1.5"><span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">{source}</span>{card.kind === "order" && card.data.tableLabel && <span className="rounded-md bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-800">{card.data.tableLabel}</span>}</div>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-600"><CalendarClock className="size-3.5 shrink-0"/>{formatDateTime(new Date(cardDate(card)))}</p>
                <ul className="space-y-1 border-y border-slate-100 py-2">{lines.slice(0, 3).map(line => <li key={line.id} className="flex gap-1.5 text-xs leading-relaxed text-slate-800"><span className="shrink-0 font-black tabular-nums">{line.quantity}×</span><span className="break-words">{line.title}</span></li>)}{lines.length > 3 && <li className="text-[11px] font-semibold text-slate-500">{t("orders.kanban.moreItems", { count: lines.length - 3 })}</li>}</ul>
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs"><strong className="text-sm tabular-nums text-slate-950">{formatCurrency(card.data.total)}</strong>{card.kind === "scheduled" && card.data.balanceDue > 0 && stage !== "completed" && <span className="text-[11px] text-slate-600">{t("orders.kanban.balance")}: {formatCurrency(card.data.balanceDue)}</span>}</div>
                {nextStage && canOperate && <button type="button" disabled={!!busyId} onClick={() => requestMove(card, nextStage)} className="inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:opacity-60"><span>{t(`orders.kanban.move.${nextStage}`)}</span>{busyId === key ? <LoaderCircle className="size-4 animate-spin"/> : <ArrowRight className="size-4"/>}</button>}
              </article>;
            })}</div>
            {!items.length && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">{t("orders.kanban.empty")}</p>}
          </section>;
        })}
      </div>
    </div>}
    <p className="text-xs text-slate-500">{t("orders.kanban.legend")}</p>
    {details && <ModalDialog title={details.data.code + " · " + details.data.customerName} onClose={() => setDetailsId(null)}>
      <p className="text-sm font-semibold text-slate-700">{cardStage(details) ? stageLabel(cardStage(details)!) : t("orders.filters.status")} · {formatDateTime(new Date(cardDate(details)))}</p>
      <ul className="divide-y rounded-xl border border-slate-200">{details.kind === "order" ? details.data.items.map(item => <li key={item.id} className="flex justify-between gap-3 p-3 text-sm"><span>{item.quantity}× {item.productName}</span><strong>{formatCurrency(item.subtotal)}</strong></li>) : details.data.items.map(item => <li key={item.id} className="flex justify-between gap-3 p-3 text-sm"><div>{item.quantity}× {item.description}{item.variation && <p className="text-xs text-slate-600">{item.variation}</p>}{item.notes && <p className="text-xs text-slate-700">{item.notes}</p>}</div><strong>{formatCurrency(item.quantity * item.unitPrice)}</strong></li>)}</ul>
      <div className="flex justify-between text-sm font-bold"><span>{t("orders.table.total")}</span><strong>{formatCurrency(details.data.total)}</strong></div>
      {details.data.notes && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{details.data.notes}</p>}
      {details.kind === "order" && formatDeliveryAddress(details.data) && <p className="text-sm">{formatDeliveryAddress(details.data)}</p>}
      {details.kind === "order" ? <button type="button" onClick={() => { setDetailsId(null); onOpenList(details.data.id); }} className="inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.manage")}</button> : <Link href="/encomendas" className="inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.manageScheduled")}</Link>}
    </ModalDialog>}
    {pending && <ModalDialog title={pending.move.kind === "settlement" ? t(posEnabled ? "orders.kanban.settlementTitle" : "orders.kanban.manage") : t("orders.kanban.confirmDelivery")} busy={!!busyId} onClose={() => setPending(null)}>
      <p className="text-sm font-black">{pending.card.data.code} · {pending.card.data.customerName}</p>
      <p className="text-sm leading-relaxed text-slate-600">{pending.move.kind === "settlement" ? t(posEnabled ? "orders.kanban.settlementExplanation" : "orders.kanban.settlementNoPdv") : t("orders.kanban.deliveryExplanation", { amount: formatCurrency(pending.card.kind === "scheduled" ? pending.card.data.balanceDue : 0) })}</p>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={!!busyId} onClick={() => setPending(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold">{t("common.actions.cancel")}</button>{pending.move.kind === "settlement" ? (posEnabled ? <Link href="/pdv" className="inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.openPdv")}</Link> : <button type="button" onClick={() => { setPending(null); onOpenList(pending.card.data.id); }} className="min-h-11 rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.manage")}</button>) : <button type="button" disabled={!!busyId} onClick={() => void performMove(pending.card, pending.target, pending.move)} className="min-h-11 rounded-xl bg-green-700 px-4 text-sm font-bold text-white disabled:opacity-50">{t("orders.kanban.confirmDelivery")}</button>}</div>
    </ModalDialog>}
    {printer.printArea}
  </section>;
}
