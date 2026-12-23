"use client";

import Link from "next/link";
import { Check, ClipboardList } from "lucide-react";
import ModalDialog from "@/components/ui/ModalDialog";
import PublicQuoteAnswers from "@/components/public-order/PublicQuoteAnswers";
import type { PublicOrderQuestion } from "@/types/public-order";
import { useFormatters, useT } from "@/i18n/provider";
import { cardDate, cardStage, type KanbanCard } from "@/lib/order-kanban";
import { itemCompositionLines } from "@/lib/item-builder";
import { formatDeliveryAddress } from "@/lib/order-fulfillment";

export default function RestaurantOrderDetails({ card, saving, onClose, onOpenList, questions }: {
  card: KanbanCard;
  saving: boolean;
  onClose: () => void;
  onOpenList: (id: string) => void;
  questions?: PublicOrderQuestion[];
}) {
  const t = useT();
  const { formatCurrency, formatDateTime } = useFormatters();
  const stage = cardStage(card);
  const items = card.kind === "order" ? card.data.items.map(item => ({
    id: item.id, name: item.productName, quantity: item.quantity,
    unitPrice: item.unitPrice, subtotal: item.subtotal,
    lines: item.composition ? itemCompositionLines(item.composition) : [],
  })) : card.data.items.map(item => ({
    id: item.id, name: item.description, quantity: item.quantity,
    unitPrice: item.unitPrice, subtotal: item.quantity * item.unitPrice,
    lines: [item.variation, item.notes].filter((value): value is string => !!value),
  }));
  const address = card.kind === "order" ? formatDeliveryAddress(card.data) : card.data.deliveryAddress;
  return <ModalDialog title={card.data.code} onClose={onClose}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="break-words text-lg font-black text-slate-950">{card.data.customerName}</p>
        {card.data.customerPhone && <p className="mt-1 text-sm text-slate-600">{card.data.customerPhone}</p>}
      </div>
      {stage && <span className={"rounded-lg px-3 py-1.5 text-xs font-black " + (stage === "completed" ? "bg-green-100 text-green-900" : "bg-orange-100 text-orange-900")}>{t(`orders.kanban.stages.${stage}`)}</span>}
      {saving && <span role="status" className="text-xs font-bold text-orange-700">{t("orders.kanban.saving")}</span>}
    </div>
    <section aria-label={t("orders.form.itemsSection")} className="overflow-hidden rounded-2xl border border-orange-200 bg-orange-50/40">
      <header className="flex items-center justify-between gap-3 border-b border-orange-200 bg-orange-50 px-4 py-3">
        <h3 className="flex items-center gap-2 text-sm font-black text-orange-900"><ClipboardList className="size-5"/>{t("orders.form.itemsSection")}</h3>
        <span className="rounded-lg bg-white px-2 py-1 text-xs font-bold tabular-nums text-orange-900">{items.reduce((sum, item) => sum + item.quantity, 0)}</span>
      </header>
      <ul className="divide-y divide-orange-100 bg-white">
        {items.map(item => <li key={item.id} className="flex items-start gap-3 px-4 py-4">
          <span className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-xl bg-orange-100 px-2 font-black tabular-nums text-orange-900">{item.quantity}{"\u00d7"}</span>
          <div className="min-w-0 flex-1">
            <p className="break-words text-base font-black text-slate-950">{item.name}</p>
            {item.lines.map((line, index) => <p key={index} className="mt-1 break-words text-sm font-medium leading-relaxed text-slate-700">{line}</p>)}
            {Number.isFinite(item.unitPrice) && <p className="mt-1 text-xs text-slate-500">{t("orders.kanban.details.unitPrice")}: {formatCurrency(item.unitPrice)}</p>}
          </div>
          <strong className="shrink-0 text-sm tabular-nums text-slate-900">{formatCurrency(item.subtotal)}</strong>
        </li>)}
        {!items.length && <li className="p-4 text-sm text-slate-600">{t("orders.empty.items")}</li>}
      </ul>
    </section>
    {card.kind==="scheduled"&&<PublicQuoteAnswers order={card.data} questions={questions}/>}
    {card.data.notes && <section className="rounded-xl border border-amber-200 bg-amber-50 p-3"><h3 className="text-xs font-black uppercase tracking-wide text-amber-900">{t("orders.form.notes")}</h3><p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-amber-950">{card.data.notes}</p></section>}
    <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="mb-3 text-sm font-black text-slate-900">{t("orders.form.dataSection")}</h3>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-slate-500">{t("orders.kanban.details.fulfillment")}</dt><dd className="font-bold">{card.data.fulfillment ? t(`orders.kanban.fulfillment.${card.data.fulfillment}`) : "\u2014"}</dd></div>
        <div><dt className="text-xs text-slate-500">{t("orders.form.scheduledTime")}</dt><dd className="font-bold">{formatDateTime(new Date(cardDate(card)))}</dd></div>
        {card.kind === "scheduled" && <div><dt className="text-xs text-slate-500">{t("orders.kanban.origin")}</dt><dd className="font-bold">{card.data.source === "PUBLIC_LINK" || card.data.origin === "PUBLIC_LINK" ? t("orders.kanban.publicLink") : t("orders.kanban.scheduled")}</dd></div>}
        {card.kind === "order" && card.data.tableLabel && <div><dt className="text-xs text-slate-500">{t("orders.kanban.fulfillment.ON_SITE")}</dt><dd className="font-bold">{card.data.tableLabel}</dd></div>}
        {card.kind === "order" && card.data.completedAt && <div><dt className="text-xs text-slate-500">{t("orders.kanban.details.completedAt")}</dt><dd className="font-bold">{formatDateTime(new Date(card.data.completedAt))}</dd></div>}
        {card.kind === "order" && card.data.createdAt && <div><dt className="text-xs text-slate-500">{t("orders.kanban.details.createdAt")}</dt><dd className="font-bold">{formatDateTime(new Date(card.data.createdAt))}</dd></div>}
        {card.kind === "order" && card.data.courierName && <div><dt className="text-xs text-slate-500">{t("orders.kanban.details.courier")}</dt><dd className="font-bold">{card.data.courierName}</dd></div>}
        {card.kind === "order" && card.data.changeFor != null && <div><dt className="text-xs text-slate-500">{t("orders.kanban.details.changeFor")}</dt><dd className="font-bold">{formatCurrency(card.data.changeFor)}</dd></div>}
        {address && <div className="sm:col-span-2"><dt className="text-xs text-slate-500">{t("orders.kanban.details.address")}</dt><dd className="break-words font-bold">{address}</dd></div>}
      </dl>
    </section>
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <h3 className="mb-3 text-sm font-black text-slate-950">{t("orders.form.summarySection")}</h3>
      <dl className="space-y-2 text-sm">
        {card.kind === "scheduled" ? <>
          <div className="flex justify-between gap-2"><dt className="text-slate-600">{t("orders.kanban.details.deposit")}</dt><dd className="font-bold">{formatCurrency(card.data.depositPaid ?? 0)}</dd></div>
          <div className="flex justify-between gap-2"><dt className="text-slate-600">{t("orders.kanban.balance")}</dt><dd className="font-bold">{formatCurrency(card.data.balanceDue)}</dd></div>
        </> : <>
          {Number.isFinite(card.data.subtotal) && <div className="flex justify-between gap-2"><dt className="text-slate-600">{t("orders.kanban.details.subtotal")}</dt><dd className="font-bold">{formatCurrency(card.data.subtotal)}</dd></div>}
          {!!card.data.discount && <div className="flex justify-between gap-2"><dt className="text-slate-600">{t("orders.kanban.details.discount")}</dt><dd className="font-bold">- {formatCurrency(card.data.discount)}</dd></div>}
          {!!card.data.deliveryFee && <div className="flex justify-between gap-2"><dt className="text-slate-600">{t("orders.kanban.details.deliveryFee")}</dt><dd className="font-bold">{formatCurrency(card.data.deliveryFee)}</dd></div>}
          {card.data.sale && <div className="flex justify-between gap-2"><dt className="text-slate-600">{t("orders.kanban.details.sale")}</dt><dd className="font-bold">{card.data.sale.code}</dd></div>}
        </>}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3"><dt className="font-black">{t("orders.table.total")}</dt><dd className="text-xl font-black tabular-nums text-green-800">{formatCurrency(card.data.total)}</dd></div>
      </dl>
    </section>
    {card.kind === "scheduled" && !!card.data.checklist?.length && <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="mb-2 text-sm font-black">{t("orders.kanban.details.checklist")}</h3>
      <ul className="space-y-1 text-sm">{card.data.checklist.map(item => <li key={item.id} className="flex items-center gap-2"><span aria-hidden className={"grid size-5 place-items-center rounded border " + (item.done ? "border-green-600 bg-green-600 text-white" : "border-slate-300")}>{item.done && <Check className="size-3"/>}</span><span className={item.done ? "text-slate-600 line-through" : "text-slate-800"}>{item.label}</span></li>)}</ul>
    </section>}
    <div className="flex flex-wrap gap-2">
      {card.kind === "order" ? <button type="button" onClick={() => onOpenList(card.data.id)} className="inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.manage")}</button> : <Link href="/encomendas" className="inline-flex min-h-11 items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white">{t("orders.kanban.manageScheduled")}</Link>}
    </div>
  </ModalDialog>;
}
