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
import type { PublicOrderQuestion } from "@/types/public-order";
import { useFormatters, useT } from "@/i18n/provider";
import { useOrders, useOrderStatus } from "@/features/orders/hooks/useOrders";
import { useScheduledOrderList, useScheduledOrderStatus } from "@/features/scheduled-orders/hooks/useScheduledOrders";
import { financialQueryKey } from "@/features/financial/hooks/useFinancialEntries";
import { cardDate, cardKey, cardStage, filterKanbanCards, getKanbanPath, projectKanbanCard, kanbanStages, type KanbanCard, type KanbanMove, type KanbanStage } from "@/lib/order-kanban";
import RestaurantOrderDetails from "./RestaurantOrderDetails";

const stages = {
  approval: { icon: Clock, accent: "border-t-amber-300", badge: "bg-amber-100 text-amber-900" },
  accepted: { icon: ClipboardList, accent: "border-t-sky-300", badge: "bg-sky-100 text-sky-900" },
  production: { icon: ChefHat, accent: "border-t-orange-400", badge: "bg-orange-100 text-orange-900" },
  ready: { icon: PackageCheck, accent: "border-t-teal-400", badge: "bg-teal-100 text-teal-900" },
  completed: { icon: Check, accent: "border-t-green-400", badge: "bg-green-100 text-green-900" },
};
type PendingMove = { card: KanbanCard; target: KanbanStage; move: KanbanMove };
type RunningMove = { actual: KanbanCard; target: KanbanStage; settlement: boolean };

export default function RestaurantOrderKanban({ scheduledEnabled, posEnabled, canOperate, onOpenList, printing, questions }: { scheduledEnabled: boolean; posEnabled: boolean; canOperate: boolean; onOpenList: (id: string) => void; printing?: { enabled: boolean; format: KitchenPrintFormat; showBalance: boolean }; questions?: PublicOrderQuestion[] }) {
  const t = useT();
  const { formatCurrency, formatDateTime } = useFormatters();
  const printer = useKitchenTicketPrinter();
  const orders = useOrders(true);
  const scheduled = useScheduledOrderList(scheduledEnabled);
  const orderStatus = useOrderStatus(false);
  const scheduledStatus = useScheduledOrderStatus(false);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"all" | KanbanCard["kind"]>("all");
  const [mode, setMode] = useState<"active" | "today" | "all">("all");
  const [dragged, setDragged] = useState<string | null>(null);
  const [hovered, setHovered] = useState<KanbanStage | null>(null);
  const [pending, setPending] = useState<PendingMove | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<Record<string, KanbanCard>>({});
  const running = useRef(new Map<string, RunningMove>());
  const printQueue = useRef<Promise<void>>(Promise.resolve());
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const cards = useMemo<KanbanCard[]>(() => [
    ...(orders.data ?? []).map(data => ({ kind: "order" as const, data })),
    ...(scheduledEnabled ? (scheduled.data ?? []).map(data => ({ kind: "scheduled" as const, data })) : []),
  ].map(card => optimistic[cardKey(card)] ?? card), [orders.data, scheduled.data, scheduledEnabled, optimistic]);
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

  function publish(card: KanbanCard) {
    if (card.kind === "order") {
      queryClient.setQueryData<import("@/types/order").Order[]>(["orders"], old => old?.map(item => item.id === card.data.id ? card.data as import("@/types/order").Order : item));
    } else {
      queryClient.setQueryData<import("@/types/scheduled-order").ScheduledOrder[]>(["scheduled-orders", "kanban"], old => old?.map(item => item.id === card.data.id ? card.data as import("@/types/scheduled-order").ScheduledOrder : item));
    }
  }

  function preview(key: string, entry: RunningMove) {
    const desired = projectKanbanCard(entry.actual, entry.target);
    setOptimistic(old => ({ ...old, [key]: desired }));
  }

  async function performMove(card: KanbanCard, target: KanbanStage) {
    if (!canOperate) return;
    const key = cardKey(card);
    const existing = running.current.get(key);
    if (existing) {
      if (kanbanStages.indexOf(target) > kanbanStages.indexOf(existing.target)) {
        existing.target = target;
        preview(key, existing);
      }
      return;
    }
    const entry: RunningMove = { actual: card, target, settlement: false };
    running.current.set(key, entry);
    preview(key, entry);
    setError("");
    setNotice("");
    try {
      // Keep the card at the intended destination while sequentially persisting
      // the required steps. Other cards have their own independent queue.
      for (;;) {
        const move = getKanbanPath(entry.actual, entry.target)[0];
        if (!move) break;
        if (move.kind === "settlement") {
          entry.settlement = true;
          break;
        }
        if (move.kind === "order") {
          const updated = await orderStatus.mutateAsync({ id: card.data.id, status: move.status });
          entry.actual = { kind: "order", data: updated };
        } else {
          const updated = await scheduledStatus.mutateAsync({ id: card.data.id, status: move.status });
          entry.actual = { kind: "scheduled", data: updated };
          if (printing?.enabled && move.status === "CONFIRMED" && updated.status === "CONFIRMED") {
            const ticket = ticketFromScheduledOrder(updated, { showBalance: printing.showBalance, balanceLabel: formatCurrency(scheduledBalance(updated.total, updated.depositPaid)) });
            const format = printing.format;
            // Acceptance issues the kitchen ticket exactly once. Queue print
            // jobs so a second acceptance cannot overwrite the first ticket.
            // Network transitions never await the browser print dialog.
            printQueue.current = printQueue.current
              .catch(() => undefined)
              .then(() => printer.autoPrint(ticket, format))
              .catch(() => { setError(card.data.code + ": " + t("orders.kanban.printFailed")); });
          }
        }
        publish(entry.actual);
        // Never loop or issue a later transition on an unexpected API response.
        if (entry.actual.data.status !== move.status) throw new Error(t("orders.errors.update"));
        preview(key, entry);
      }
      if (entry.settlement) {
        setPending(old => old ?? { card: entry.actual, target: "completed", move: { kind: "settlement" } });
      } else {
        setPending(old => old && cardKey(old.card) === key
          ? entry.target === "completed" ? null : { ...old, card: entry.actual }
          : old);
      }
      const actualStage = cardStage(entry.actual);
      if (actualStage) setNotice(t("orders.kanban.updated", { code: card.data.code, stage: stageLabel(actualStage) }));
    } catch (cause) {
      // Intermediate steps may already be saved. Roll back ONLY to the last
      // acknowledged status, never to the initial quote or fictitious target.
      const message = cause instanceof Error ? cause.message : t("orders.errors.update");
      setError(card.data.code + ": " + message);
      setPending(old => old && cardKey(old.card) === key ? { ...old, card: entry.actual } : old);
    } finally {
      publish(entry.actual);
      running.current.delete(key);
      setOptimistic(old => { const next = { ...old }; delete next[key]; return next; });
      if (!running.current.size) {
        void queryClient.invalidateQueries({ queryKey: ["orders"] });
        void queryClient.invalidateQueries({ queryKey: ["tables"] });
        void queryClient.invalidateQueries({ queryKey: ["scheduled-orders"] });
        void queryClient.invalidateQueries({ queryKey: financialQueryKey });
      }

    }
  }

  function requestMove(card: KanbanCard, target: KanbanStage) {
    if (!canOperate) return;
    const path = getKanbanPath(card, target);
    const last = path.at(-1);
    if (!last) return;
    setError("");
    setDetailsId(null);
    if (last.kind === "scheduled" && last.confirmReceipt) {
      setPending({ card, target, move: last });
      return;
    }
    if (last.kind === "settlement" && path.length === 1 && !running.current.has(cardKey(card))) {
      setPending({ card, target, move: last });
      return;
    }
    void performMove(card, target);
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
          const stageCards = filtered.filter(card => cardStage(card) === stage);
          const items = stage === "completed" ? stageCards.sort((a, b) => {
            const completedDate = (card: KanbanCard) => card.kind === "order" ? card.data.completedAt ?? cardDate(card) : cardDate(card);
            return new Date(completedDate(b)).valueOf() - new Date(completedDate(a)).valueOf();
          }) : stageCards;
          const style = stages[stage];
          const Icon = style.icon;
          const validTarget = draggingCard && getKanbanPath(draggingCard, stage).length > 0;
          return <section key={stage} aria-label={stageLabel(stage)}
            onDragOver={event => { if (canOperate && validTarget) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; setHovered(stage); } }}
            onDragLeave={event => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setHovered(null); }}
            onDrop={event => { event.preventDefault(); setHovered(null); setDragged(null); if (draggingCard && validTarget) requestMove(draggingCard, stage); }}
            className={`min-h-[330px] rounded-xl border border-t-4 p-2.5 transition-colors ${style.accent} ${hovered === stage && validTarget ? "border-orange-400 bg-orange-50 ring-2 ring-orange-400" : "border-slate-200 bg-white/60"}`}>
            <header className="mb-3 flex items-center gap-2"><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${style.badge}`}><Icon className="size-4"/></span><h3 className="min-w-0 flex-1 text-sm font-black leading-tight text-slate-900">{stageLabel(stage)}</h3><span className="rounded-full bg-white px-2 py-1 text-xs font-bold tabular-nums text-slate-700">{items.length}</span></header>
            <div className="space-y-2.5">{items.map(card => {
              const key = cardKey(card);
              if (stage === "completed") return <article key={key} aria-label={card.data.code}>
                <button type="button" onClick={() => { setError(""); setDetailsId(key); }} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-green-100 bg-white px-3 py-2 text-left shadow-sm hover:border-green-400 focus-visible:outline-2 focus-visible:outline-green-700">
                  <span className="font-mono text-sm font-bold text-slate-900">{card.data.code}</span>
                  {optimistic[key] ? <LoaderCircle aria-label={t("orders.kanban.saving")} className="size-4 shrink-0 animate-spin text-orange-600"/> : <Check aria-hidden className="size-4 shrink-0 text-green-700"/>}
                </button>
              </article>;
              const nextStage = kanbanStages.find(next => getKanbanPath(card, next).length > 0);
              const editable = canOperate && !!nextStage;
              const pendingQuote=card.kind==="scheduled"&&card.data.status==="QUOTE"&&(card.data.needsHumanConversation||card.data.priceReviewPending);
              const lines = card.kind === "order" ? card.data.items.map(item => ({ id: item.id, title: item.productName, quantity: item.quantity })) : card.data.items.map(item => ({ id: item.id, title: [item.description, item.variation].filter(Boolean).join(" · "), quantity: item.quantity }));
              const source = card.kind === "scheduled" ? (card.data.source === "PUBLIC_LINK" || card.data.origin === "PUBLIC_LINK" ? t("orders.kanban.publicLink") : t("orders.kanban.scheduled")) : t(`orders.kanban.fulfillment.${card.data.fulfillment}`);
              return <article key={key} aria-label={card.data.code} draggable={editable}
                onDragStart={event => { if (!editable) { event.preventDefault(); return; } event.dataTransfer.setData("text/plain", key); event.dataTransfer.effectAllowed = "move"; setDragged(key); }}
                onDragEnd={() => { setDragged(null); setHovered(null); }}
                onClick={() => { setError(""); setDetailsId(key); }}
                className={`group space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm ${editable ? "cursor-grab active:cursor-grabbing" : ""} ${dragged === key ? "opacity-50" : ""}`}>
                <div className="flex items-start gap-2"><button type="button" onClick={event => { event.stopPropagation(); setError(""); setDetailsId(key); }} className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-orange-600"><p className="font-mono text-[11px] font-bold text-orange-700">{card.data.code}</p><p className="break-words text-sm font-black text-slate-950">{card.data.customerName}</p></button>{editable && <GripVertical aria-hidden className="mt-0.5 size-4 shrink-0 text-slate-400"/>}</div>
                <div className="flex flex-wrap items-center gap-1.5">{optimistic[key] && <span role="status" className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-1 text-[11px] font-semibold text-orange-800"><LoaderCircle className="size-3 animate-spin"/>{t("orders.kanban.saving")}</span>}<span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700">{source}</span>{pendingQuote&&<span className="rounded-md bg-purple-100 px-2 py-1 text-[11px] font-bold text-purple-900">{t("publicOrder.quote.pendingPrice")}</span>}{card.kind === "order" && card.data.tableLabel && <span className="rounded-md bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-800">{card.data.tableLabel}</span>}</div>
                <p className="flex items-center gap-1.5 text-[11px] text-slate-600"><CalendarClock className="size-3.5 shrink-0"/>{formatDateTime(new Date(cardDate(card)))}</p>
                <ul className="space-y-1 border-y border-slate-100 py-2">{lines.slice(0, 3).map(line => <li key={line.id} className="flex gap-1.5 text-xs leading-relaxed text-slate-800"><span className="shrink-0 font-black tabular-nums">{line.quantity}×</span><span className="break-words">{line.title}</span></li>)}{lines.length > 3 && <li className="text-[11px] font-semibold text-slate-500">{t("orders.kanban.moreItems", { count: lines.length - 3 })}</li>}</ul>
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs"><strong className="text-sm tabular-nums text-slate-950">{pendingQuote?t("publicOrder.quote.pendingPrice"):formatCurrency(card.data.total)}</strong>{card.kind === "scheduled" && card.data.balanceDue > 0 && !pendingQuote && <span className="text-[11px] text-slate-600">{t("orders.kanban.balance")}: {formatCurrency(card.data.balanceDue)}</span>}</div>
                {pendingQuote&&canOperate&&<button type="button" onClick={event=>{event.stopPropagation();setDetailsId(key);}} className="min-h-10 w-full rounded-lg border border-purple-200 px-3 text-xs font-bold text-purple-900 hover:bg-purple-50">{t("publicOrder.quote.reviewAction")}</button>}
                {nextStage && canOperate && <button type="button" onClick={event => { event.stopPropagation(); requestMove(card, nextStage); }} className="inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-orange-600 disabled:opacity-60"><span>{t(`orders.kanban.move.${nextStage}`)}</span><ArrowRight className="size-4"/></button>}
              </article>;
            })}</div>
            {!items.length && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">{t("orders.kanban.empty")}</p>}
          </section>;
        })}
      </div>
    </div>}
    <p className="text-xs text-slate-500">{t("orders.kanban.legend")}</p>
    {details && <RestaurantOrderDetails card={details} questions={questions} saving={!!optimistic[cardKey(details)]} onClose={() => setDetailsId(null)} onOpenList={id => { setDetailsId(null); onOpenList(id); }} />}
    {pending && <ModalDialog title={pending.move.kind === "settlement" ? t(posEnabled ? "orders.kanban.settlementTitle" : "orders.kanban.manage") : t("orders.kanban.confirmDelivery")} onClose={() => setPending(null)}>
      <p className="text-sm font-black">{pending.card.data.code} · {pending.card.data.customerName}</p>
      <p className="text-sm leading-relaxed text-slate-600">{pending.move.kind === "settlement" ? t(posEnabled ? "orders.kanban.settlementExplanation" : "orders.kanban.settlementNoPdv") : t("orders.kanban.deliveryExplanation", { amount: formatCurrency(pending.card.kind === "scheduled" ? pending.card.data.balanceDue : 0) })}</p>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setPending(null)} className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold">{t("common.actions.cancel")}</button>{pending.move.kind === "settlement" ? (posEnabled ? <Link href="/pdv" className="inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.openPdv")}</Link> : <button type="button" onClick={() => { setPending(null); onOpenList(pending.card.data.id); }} className="min-h-11 rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.manage")}</button>) : <button type="button" onClick={() => { const { card, target } = pending; setPending(null); void performMove(card, target); }} className="min-h-11 rounded-xl bg-green-700 px-4 text-sm font-bold text-white disabled:opacity-50">{t("orders.kanban.confirmDelivery")}</button>}</div>
    </ModalDialog>}
    {printer.printArea}
  </section>;
}
