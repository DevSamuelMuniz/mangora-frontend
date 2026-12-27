"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";

import { useFormatters, useT } from "@/i18n/provider";
import { useCustomers } from "@/features/customers/hooks/useCustomers";
import { useEmployees } from "@/features/employees/hooks/useEmployees";
import { useProducts } from "@/features/products/hooks/useProducts";
import { scheduledBalance, scheduledItemsTotal, quoteItemsTotal } from "@/lib/scheduled-orders";
import type {
  ScheduledOrder,
  ScheduledOrderFulfillment,
  ScheduledOrderInput,
  ScheduledOrderStatus,
} from "@/types/scheduled-order";
import RegistrationAssistant from "@/components/registration-assistant/RegistrationAssistant";
import { formatMoneyForInput } from "@/lib/registration-assistant";

type ItemDraft = {
  productId: string | null;
  description: string;
  variation: string;
  quantity: string;
  unitPrice: string;
  notes: string;
};

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-orange-500";
const labelClass = "block text-xs font-bold text-slate-700";

function parseMoney(value: string): number {
  const normalized = value.trim(); const parsed = Number(normalized.includes(",") ? normalized.replace(/\./g, "").replace(",", ".") : normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function tomorrowAt(hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, 0, 0, 0);
  return toLocalInput(date.toISOString());
}

/**
 * Nova encomenda rápida / edição: cliente (busca ou nome livre), itens do
 * catálogo ou descrição livre com variação, data/hora, entrega/retirada,
 * total dos itens, sinal e restante ao vivo, responsável e checklist.
 */
export default function ScheduledOrderForm({
  initial,
  busy,
  onCancel,
  onSubmit,
}: {
  initial: ScheduledOrder | null;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (payload: ScheduledOrderInput) => Promise<void>;
}) {
  const t = useT();
  const { formatCurrency } = useFormatters();
  const { data: customers } = useCustomers();
  const { data: products } = useProducts();
  const { data: employees } = useEmployees();

  const [customerId, setCustomerId] = useState<string | null>(initial?.customerId ?? null);
  const [customerName, setCustomerName] = useState(initial?.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(initial?.customerPhone ?? "");
  const [scheduledFor, setScheduledFor] = useState(
    initial ? toLocalInput(initial.scheduledFor) : tomorrowAt(15),
  );
  const [fulfillment, setFulfillment] = useState<ScheduledOrderFulfillment>(
    initial?.fulfillment ?? "PICKUP",
  );
  const [deliveryAddress, setDeliveryAddress] = useState(initial?.deliveryAddress ?? "");
  const [status, setStatus] = useState<ScheduledOrderStatus>(initial?.status ?? "CONFIRMED");
  const [deposit, setDeposit] = useState(initial ? formatMoneyForInput(initial.depositPaid) : "");
  const [assigneeId, setAssigneeId] = useState(initial?.assigneeId ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [checklistText, setChecklistText] = useState(
    (initial?.checklist ?? []).map((item) => item.label).join("\n"),
  );
  const [items, setItems] = useState<ItemDraft[]>(
    initial?.items.length
      ? initial.items.map((item) => ({
          productId: item.productId ?? null,
          description: item.description,
          variation: item.variation ?? "",
          quantity: String(item.quantity),
          unitPrice: formatMoneyForInput(item.unitPrice),
          notes: item.notes ?? "",
        }))
      : [{ productId: null, description: "", variation: "", quantity: "1", unitPrice: "", notes: "" }],
  );
  const isQuoteReview=initial?.status==="QUOTE"&&(initial.needsHumanConversation||initial.priceReviewPending);
  const [productSearch, setProductSearch] = useState("");
  const [error, setError] = useState("");

  const total = useMemo(
    () =>
      (isQuoteReview ? quoteItemsTotal : scheduledItemsTotal)(
        items.filter(item=>item.description.trim()).map((item) => ({
          quantity: Number(item.quantity.replace(",", ".")) || 1,
          unitPrice: parseMoney(item.unitPrice),
        })),
      ),
    [items,isQuoteReview],
  );
  const balance = scheduledBalance(total, parseMoney(deposit));

  const customerMatches = useMemo(() => {
    const term = customerName.trim().toLowerCase();
    if (term.length < 2 || customerId) return [];
    return (customers ?? [])
      .filter(
        (customer) =>
          customer.name.toLowerCase().includes(term) ||
          customer.phone.replace(/\D/g, "").includes(term.replace(/\D/g, "")),
      )
      .slice(0, 5);
  }, [customers, customerName, customerId]);

  const productMatches = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    if (term.length < 2) return [];
    return (products ?? [])
      .filter((product) => product.active && product.name.toLowerCase().includes(term))
      .slice(0, 6);
  }, [products, productSearch]);

  function patchItem(index: number, patch: Partial<ItemDraft>) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function handleSubmit() {
    const cleanItems = items.filter((item) => item.description.trim());
    if (!customerName.trim()) return setError(t("scheduledOrders.requiredCustomer"));
    if (!scheduledFor) return setError(t("scheduledOrders.requiredWhen"));
    if (!cleanItems.length) return setError(t("scheduledOrders.requiredItems"));
    if (fulfillment === "DELIVERY" && !deliveryAddress.trim()) {
      return setError(t("scheduledOrders.requiredAddress"));
    }
    if(isQuoteReview && cleanItems.some(item=>parseMoney(item.unitPrice)<=0.01 || !Number.isFinite(Number(item.quantity.replace(",", "."))) || Number(item.quantity.replace(",", "."))<=0)) return setError(t("publicOrder.quote.invalidReviewPrice"));
    setError("");
    const previousChecklist = new Map((initial?.checklist ?? []).map((item) => [item.label, item]));
    await onSubmit({
      customerId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim() || null,
      scheduledFor: new Date(scheduledFor).toISOString(),
      fulfillment,
      deliveryAddress: fulfillment === "DELIVERY" ? deliveryAddress.trim() : null,
      ...(!initial ? {status} : {}),
      total,
      depositPaid: parseMoney(deposit),
      notes: notes.trim() || null,
      assigneeId: assigneeId || null,
      checklist: checklistText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map(
          (label) =>
            previousChecklist.get(label) ?? {
              id: `tmp-${label.toLowerCase().replace(/\s+/g, "-")}`,
              label,
              done: false,
              assigneeId: assigneeId || null,
            },
        ),
      items: cleanItems.map((item) => ({
        productId: item.productId,
        description: item.description.trim(),
        variation: item.variation.trim() || null,
        quantity: Number(item.quantity.replace(",", ".")) || 1,
        unitPrice: parseMoney(item.unitPrice),
        notes: item.notes.trim() || null,
      })),
    });
  }

  return (
    <section
      aria-label={initial ? t("scheduledOrders.edit") : t("scheduledOrders.new")}
      className="mt-5 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-black text-slate-950">
          {initial ? t("scheduledOrders.edit") : t("scheduledOrders.new")}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t("scheduledOrders.close")}
          className="rounded-lg p-2 text-slate-500 hover:bg-white"
        >
          <X className="size-4" />
        </button>
      </div>

      {!initial && (
        <div className="mt-4">
          <RegistrationAssistant
            kind="scheduled-order"
            onApply={(fields) => {
              const notApplied: string[] = [];
              if (typeof fields.customerName === "string") {
                setCustomerName(fields.customerName);
                setCustomerId(null);
              }
              if (typeof fields.customerPhone === "string") setCustomerPhone(fields.customerPhone);
              if (typeof fields.scheduledFor === "string") setScheduledFor(fields.scheduledFor);
              if (fields.fulfillment === "DELIVERY" || fields.fulfillment === "PICKUP") {
                setFulfillment(fields.fulfillment);
              }
              if (typeof fields.deliveryAddress === "string") setDeliveryAddress(fields.deliveryAddress);
              if (fields.depositPaid !== undefined) setDeposit(formatMoneyForInput(fields.depositPaid));
              if (typeof fields.notes === "string") setNotes(fields.notes);
              const rawItems = Array.isArray(fields.items)
                ? (fields.items as { description: string; quantity: number; unitPrice?: number }[])
                : [];
              if (rawItems.length) {
                setItems(rawItems.map((item) => ({
                  productId: null,
                  description: item.description,
                  variation: "",
                  quantity: String(item.quantity),
                  unitPrice: item.unitPrice !== undefined ? formatMoneyForInput(item.unitPrice) : "",
                  notes: "",
                })));
                const itemsTotal = rawItems.reduce(
                  (sum, item) => sum + item.quantity * (item.unitPrice ?? 0), 0,
                );
                if (typeof fields.total === "number" && Math.abs(fields.total - itemsTotal) > 0.01) {
                  notApplied.push("total");
                }
              } else if (fields.total !== undefined) {
                notApplied.push("total");
              }
              return notApplied;
            }}
          />
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative">
          <label className={labelClass} htmlFor="scheduled-customer">
            {t("scheduledOrders.customer")}
          </label>
          <input
            id="scheduled-customer"
            className={inputClass}
            value={customerName}
            placeholder={t("scheduledOrders.customerSearch")}
            onChange={(event) => {
              setCustomerName(event.target.value);
              setCustomerId(null);
            }}
          />
          {customerMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              {customerMatches.map((customer) => (
                <li key={customer.id}>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left text-sm font-semibold hover:bg-orange-50"
                    onClick={() => {
                      setCustomerId(customer.id);
                      setCustomerName(customer.name);
                      setCustomerPhone(customer.phone ?? "");
                    }}
                  >
                    {customer.name}
                    {customer.phone ? <span className="text-slate-400"> · {customer.phone}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <label className={labelClass} htmlFor="scheduled-phone">
            {t("scheduledOrders.phone")}
          </label>
          <input
            id="scheduled-phone"
            className={inputClass}
            inputMode="tel"
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="scheduled-when">
            {t("scheduledOrders.when")}
          </label>
          <input
            id="scheduled-when"
            type="datetime-local"
            className={inputClass}
            value={scheduledFor}
            onChange={(event) => setScheduledFor(event.target.value)}
          />
        </div>
        <div>
          <span className={labelClass}>{t("scheduledOrders.fulfillment")}</span>
          <div className="mt-1 flex gap-2" role="group" aria-label={t("scheduledOrders.fulfillment")}>
            {(["PICKUP", "DELIVERY"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={fulfillment === value}
                onClick={() => setFulfillment(value)}
                className={`h-11 flex-1 rounded-xl px-3 text-sm font-black transition ${
                  fulfillment === value
                    ? "bg-orange-600 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t(value === "DELIVERY" ? "scheduledOrders.delivery" : "scheduledOrders.pickup")}
              </button>
            ))}
          </div>
        </div>
        {fulfillment === "DELIVERY" && (
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="scheduled-address">
              {t("scheduledOrders.address")}
            </label>
            <input
              id="scheduled-address"
              className={inputClass}
              value={deliveryAddress}
              onChange={(event) => setDeliveryAddress(event.target.value)}
            />
          </div>
        )}
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-black text-slate-950">{t("scheduledOrders.items")}</h3>
        {isQuoteReview && <p className="mt-2 rounded-xl bg-amber-100 p-3 text-sm font-semibold text-amber-900">{t("publicOrder.quote.operatorHint")}</p>}
        <div className="relative mt-2 max-w-md">
          <input
            className={inputClass}
            value={productSearch}
            placeholder={t("scheduledOrders.itemSearch")}
            aria-label={t("scheduledOrders.itemSearch")}
            onChange={(event) => setProductSearch(event.target.value)}
          />
          {productMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              {productMatches.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold hover:bg-orange-50"
                    onClick={() => {
                      setItems((current) => [
                        ...current.filter((item) => item.description.trim()),
                        {
                          productId: product.id,
                          description: product.name,
                          variation: "",
                          quantity: "1",
                          unitPrice: formatMoneyForInput(product.price),
                          notes: "",
                        },
                      ]);
                      setProductSearch("");
                    }}
                  >
                    <span>{product.name}</span>
                    <span className="text-slate-400">{formatCurrency(product.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-3 space-y-2">
          {items.map((item, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-[2fr_1fr_5rem_7rem_auto]"
            >
              <input
                className={inputClass}
                value={item.description}
                placeholder={t("scheduledOrders.description")}
                aria-label={t("scheduledOrders.description")}
                onChange={(event) =>
                  patchItem(index, { description: event.target.value, productId: null })
                }
              />
              <input
                className={inputClass}
                value={item.variation}
                placeholder={t("scheduledOrders.variation")}
                aria-label={t("scheduledOrders.variation")}
                onChange={(event) => patchItem(index, { variation: event.target.value })}
              />
              <input
                className={inputClass}
                inputMode="decimal"
                value={item.quantity}
                placeholder={t("scheduledOrders.quantity")}
                aria-label={t("scheduledOrders.quantity")}
                onChange={(event) => patchItem(index, { quantity: event.target.value })}
              />
              <input
                className={inputClass}
                inputMode="decimal"
                value={item.unitPrice}
                placeholder={t("scheduledOrders.unitPrice")}
                aria-label={t("scheduledOrders.unitPrice")}
                onChange={(event) => patchItem(index, { unitPrice: event.target.value })}
              />
              <button
                type="button"
                aria-label={t("scheduledOrders.removeItem")}
                disabled={items.length === 1}
                onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                className="rounded-xl p-2 text-red-600 hover:bg-red-50 disabled:opacity-30"
              >
                <Trash2 className="size-4" />
              </button>
              <input
                className={`${inputClass} sm:col-span-5`}
                value={item.notes}
                placeholder={t("scheduledOrders.itemNotes")}
                aria-label={t("scheduledOrders.itemNotes")}
                onChange={(event) => patchItem(index, { notes: event.target.value })}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setItems((current) => [
              ...current,
              { productId: null, description: "", variation: "", quantity: "1", unitPrice: "", notes: "" },
            ])
          }
          className="mt-2 flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-700 hover:bg-slate-50"
        >
          <Plus className="size-4" /> {t("scheduledOrders.freeItem")}
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-white px-4 py-3">
          <span className={labelClass}>{t("scheduledOrders.total")}</span>
          <p className="text-xl font-black text-slate-950">{formatCurrency(total)}</p>
        </div>
        <div>
          <label className={labelClass} htmlFor="scheduled-deposit">
            {t("scheduledOrders.deposit")}
          </label>
          <input
            id="scheduled-deposit"
            className={inputClass}
            inputMode="decimal"
            value={deposit}
            onChange={(event) => setDeposit(event.target.value)}
          />
        </div>
        <div className="rounded-xl bg-emerald-50 px-4 py-3">
          <span className={labelClass}>{t("scheduledOrders.balance")}</span>
          <p className="text-xl font-black text-emerald-800">{formatCurrency(balance)}</p>
        </div>
      </div>


      <details
        open={Boolean(initial && (initial.notes || initial.checklist?.length || initial.assigneeId))}
        className="group mt-4 rounded-xl border border-slate-200 bg-white"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 focus-visible:outline-2 focus-visible:outline-orange-600">
          <span>{t("scheduledOrders.moreDetails")}</span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="grid gap-3 border-t border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="scheduled-assignee">
            {t("scheduledOrders.assignee")}
          </label>
          <select
            id="scheduled-assignee"
            className={inputClass}
            value={assigneeId}
            onChange={(event) => setAssigneeId(event.target.value)}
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
        </div>
        {!initial && (
          <div>
            <label className={labelClass} htmlFor="scheduled-status">
              {t("scheduledOrders.initialStatus")}
            </label>
            <select
              id="scheduled-status"
              className={inputClass}
              value={status}
              onChange={(event) => setStatus(event.target.value as ScheduledOrderStatus)}
            >
              <option value="QUOTE">{t("scheduledOrders.status.QUOTE")}</option>
              <option value="CONFIRMED">{t("scheduledOrders.status.CONFIRMED")}</option>
            </select>
          </div>
        )}
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="scheduled-notes">
            {t("scheduledOrders.notes")}
          </label>
          <textarea
            id="scheduled-notes"
            className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-orange-500"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="scheduled-checklist">
            {t("scheduledOrders.checklist")}
          </label>
          <textarea
            id="scheduled-checklist"
            className="min-h-20 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-orange-500"
            placeholder={t("scheduledOrders.checklistHint")}
            value={checklistText}
            onChange={(event) => setChecklistText(event.target.value)}
          />
        </div>
        </div>
      </details>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSubmit()}
          className="h-11 rounded-xl bg-orange-600 px-5 text-sm font-black text-white hover:bg-orange-700 disabled:opacity-50"
        >
          {busy ? t("scheduledOrders.saving") : t("scheduledOrders.save")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-700 hover:bg-slate-50"
        >
          {t("scheduledOrders.close")}
        </button>
      </div>
    </section>
  );
}
