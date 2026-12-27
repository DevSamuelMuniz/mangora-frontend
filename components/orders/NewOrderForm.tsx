"use client";

import { useFormatters } from "@/i18n/provider";

import Link from "next/link";
import { useI18n, useT } from "@/i18n/provider";
import { useRouter } from "next/navigation";
import { FormEvent, type ReactNode, useMemo, useState } from "react";
import { ArrowLeft, LoaderCircle, Minus, PackagePlus, Plus, Save, ShoppingBag, Trash2 } from "lucide-react";

import { fulfillmentLabels, orderChannelLabels, type FulfillmentMethod, type OrderChannel } from "@/types/order";
import type { Product } from "@/types/product";

import { brazilDateKey, brazilDateTimeToIso } from "@/lib/timezone";
import { computeOrderTotal, parseMoneyInput, validateOrderFulfillment } from "@/lib/order-fulfillment";
import { useCreateOrder } from "@/features/orders/hooks/useOrders";
import { useSaleOptions } from "@/features/sales/hooks/useSales";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { useTables } from "@/features/tables/hooks/useTables";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import { ticketFromOrder } from "@/lib/kitchen-ticket";
import { useKitchenTicketPrinter } from "@/components/printing/KitchenTicket";
import TablePicker from "@/components/tables/TablePicker";
import RegistrationAssistant from "@/components/registration-assistant/RegistrationAssistant";
import { matchAssistantOrder } from "@/lib/registration-assistant";

type CartItem = { product: Product; quantity: number };
const channels = Object.keys(orderChannelLabels) as OrderChannel[];
const fulfillments = Object.keys(fulfillmentLabels) as FulfillmentMethod[];

export default function NewOrderForm() {
  const { formatCurrency } = useFormatters();
  const t = useT();
  const { locale } = useI18n();
  const router = useRouter();
  const { data: options, isLoading: loadingOptions, error: optionsError } = useSaleOptions();
  const createOrder = useCreateOrder();
  const { data: company } = useCompanySettings();
  const printer = useKitchenTicketPrinter();
  // Grade de mesas só no restaurante com o módulo ligado; sem mesas
  // cadastradas, o campo de texto livre continua valendo.
  const segment = normalizeSegment(company?.presetSegment ?? company?.segment);
  const tablesEnabled = segment === "RESTAURANT" && resolveModules(segment, company?.modules).has("tables");
  const { data: tables } = useTables(tablesEnabled);
  const activeTables = (tables ?? []).filter((table) => table.active);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const selectedTable = activeTables.find((table) => table.id === selectedTableId) ?? null;
  const loading = createOrder.isPending;
  // Item montado exige composição e o backend rejeita o
  // item sem ela: fora desta lista, montada é lançada pelo PDV.
  const builderProducts = useMemo(
    () => (options?.products ?? []).filter((product) => product.active && Boolean(product.builderKind)),
    [options],
  );
  const products = useMemo(
    () => (options?.products ?? []).filter((product) => product.active && !product.builderKind && (!product.trackStock || product.stock - product.reservedStock > 0)),
    [options],
  );
  const customers = useMemo(() => (options?.customers ?? []).filter((customer) => customer.active), [options]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [items, setItems] = useState<CartItem[]>([]);
  const [error, setError] = useState("");
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>("COUNTER");
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");
  const [scheduledDate, setScheduledDate] = useState(localDateValue());
  const [scheduledTime, setScheduledTime] = useState("12:30");
  const [deliveryStreet: deliveryStreetValue, setDeliveryStreet] = useState("");
  const [deliveryFeeInput, setDeliveryFeeInput] = useState("");
  const [changeForInput, setChangeForInput] = useState("");

  const errorMessage = error || (optionsError instanceof Error ? optionsError.message : "");

  // Estado derivado: pré-seleciona o primeiro produto disponível quando as opções carregam.
  const [selectionApplied, setSelectionApplied] = useState(false);
  if (!selectionApplied && products[0]) {
    setSelectedProductId(products[0].id);
    setSelectionApplied(true);
  }

  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0), [items]);
  const deliveryFee = fulfillment === "DELIVERY" ? parseMoneyInput(deliveryFeeInput) : 0;
  const total = computeOrderTotal(subtotal, 0, fulfillment, deliveryFee);

  function addProduct() {
    const product = products.find((item) => item.id === selectedProductId);
    if (!product) return;
    setItems((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (!existing) return [...current, { product, quantity: 1 }];
      const available = product.stock - product.reservedStock;
      if (product.trackStock && existing.quantity >= available) return current;
      return current.map((item) => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
    });
    setError("");
  }

  function changeQuantity(productId: string, delta: number) {
    setItems((current) => current.flatMap((item) => {
      if (item.product.id !== productId) return [item];
      const next = item.quantity + delta;
      if (next <= 0) return [];
      if (item.product.trackStock && next > item.product.stock - item.product.reservedStock) return [item];
      return [{ ...item, quantity: next }];
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError("");
    if (!customerId) return setError(t("orders.form.errors.customer"));
    if (!items.length) return setError(t("orders.form.errors.empty"));
    const tableLabel = selectedTable?.name ?? String(formData.get("tableLabel") ?? "").trim();
    const deliveryStreetValue = deliveryStreet.trim();
    const deliveryDistrict = String(formData.get("deliveryDistrict") ?? "").trim();
    const changeFor = changeForInput.trim() ? parseMoneyInput(changeForInput) : null;
    const fulfillmentError = validateOrderFulfillment(
      { fulfillment, deliveryFee, changeFor, tableLabel, deliveryStreet: deliveryStreetValue, deliveryDistrict }, total,
    );
    if (fulfillmentError) return setError(fulfillmentError);
    try {
      const created = await createOrder.mutateAsync({
        customerId,
        channel: formData.get("channel"),
        fulfillment,
        ...(fulfillment === "ON_SITE" ? (selectedTable ? { tableId: selectedTable.id, tableLabel } : { tableLabel }) : {}),
        ...(fulfillment === "DELIVERY" ? {
          deliveryFee,
          deliveryStreet: deliveryStreetValue,
          deliveryNumber: String(formData.get("deliveryNumber") ?? "").trim() || undefined,
          deliveryDistrict,
          deliveryCity: String(formData.get("deliveryCity") ?? "").trim() || undefined,
          deliveryReference: String(formData.get("deliveryReference") ?? "").trim() || undefined,
          courierName: String(formData.get("courierName") ?? "").trim() || undefined,
        } : {}),
        ...(changeFor !== null ? { changeFor } : {}),
        scheduledAt: brazilDateTimeToIso(scheduledDate, scheduledTime),
        discount: 0,
        notes: notes.trim() || undefined,
        items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
      });
      // Comanda automática: imprime antes de sair da tela (o diálogo de
      // impressão é do sistema; navegar antes cancelaria a comanda).
      if (company?.kitchenAutoPrint) {
        await printer.autoPrint(ticketFromOrder(created), company.kitchenPrintFormat ?? "THERMAL_80");
      }
      router.push(`/pedidos?toast=${encodeURIComponent(t("orders.form.created"))}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("orders.form.errors.save"));
    }
  }

  return (
    <section>
      <div className="flex items-start gap-3"><Link href="/pedidos" aria-label="Voltar para pedidos" className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:border-orange-200 hover:text-orange-600"><ArrowLeft className="size-4" /></Link><div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">Comercial</p><h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{t("orders.form.title")}</h1><p className="mt-1 text-xs text-slate-500">{t("orders.form.subtitle")}</p></div></div>

      <div className="mt-5">
        <RegistrationAssistant
          kind="scheduled-order"
          onApply={(fields) => {
            const matched = matchAssistantOrder(fields, customers, products);
            const notApplied = [...matched.notApplied];
            if (matched.customerId) setCustomerId(matched.customerId);
            if (matched.items.length) {
              setItems(matched.items.flatMap((item) => {
                const product = products.find((candidate) => candidate.id === item.productId);
                return product ? [{ product, quantity: item.quantity }] : [];
              }));
            }
            if (fields.fulfillment === "DELIVERY") setFulfillment("DELIVERY");
            else if (fields.fulfillment === "PICKUP") setFulfillment("COUNTER");
            if (typeof fields.deliveryAddress === "string") {
              setFulfillment("DELIVERY");
              setDeliveryStreet(fields.deliveryAddress);
            }
            if (typeof fields.scheduledFor === "string" && fields.scheduledFor.includes("T")) {
              const [date, time] = fields.scheduledFor.split("T");
              if (date) setScheduledDate(date);
              if (time) setScheduledTime(time.slice(0, 5));
            }
            if (typeof fields.notes === "string") setNotes(fields.notes);
            if (fields.total !== undefined && !notApplied.includes("total")) notApplied.push("total");
            setError("");
            return notApplied;
          }}
        />
      </div>

      <form onSubmit={handleSubmit} className="mt-5 grid items-start gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <SectionTitle icon={<ShoppingBag className="size-4" />} title="Dados do pedido" description={t("orders.form.dataHint")} />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Cliente" id="customerId" className="sm:col-span-2"><select id="customerId" name="customerId" required value={customerId} onChange={(event) => setCustomerId(event.target.value)} className={inputClassName}><option value="" disabled>Selecione o cliente</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.tradeName || customer.name}</option>)}</select></Field>
              <Field label="Canal" id="channel"><select id="channel" name="channel" defaultValue="COUNTER" className={inputClassName}>{channels.map((channel) => <option key={channel} value={channel}>{orderChannelLabels[channel]}</option>)}</select></Field>
              <Field label="Tipo de pedido" id="fulfillment"><select id="fulfillment" name="fulfillment" value={fulfillment} onChange={(event) => setFulfillment(event.target.value as FulfillmentMethod)} className={inputClassName}>{fulfillments.map((method) => <option key={method} value={method}>{fulfillmentLabels[method]}</option>)}</select></Field>
              {fulfillment === "ON_SITE" && (activeTables.length ? <div className="sm:col-span-2"><p className="mb-1.5 text-xs font-bold text-slate-700">Clique na mesa do cliente</p><TablePicker tables={activeTables} selectedId={selectedTableId} onSelect={(table) => setSelectedTableId(table.id)} formatCurrency={(value) => formatCurrency(value, locale)} />{!selectedTable && <p className="mt-1.5 text-[11px] font-semibold text-orange-700">Escolha a mesa para a comanda sair com o número dela.</p>}</div> : <Field label="Mesa/comanda" id="tableLabel"><input id="tableLabel" name="tableLabel" required maxLength={60} placeholder="Ex.: Mesa 4" className={inputClassName} /></Field>)}
              {fulfillment === "DELIVERY" && <>
                <Field label="Rua de entrega" id="deliveryStreet"><input id="deliveryStreet" name="deliveryStreet" required maxLength={160} placeholder="Rua, avenida..." value={deliveryStreet} onChange={(event) => setDeliveryStreet(event.target.value)} className={inputClassName} /></Field>
                <Field label="Número" id="deliveryNumber"><input id="deliveryNumber" name="deliveryNumber" maxLength={30} placeholder="123" className={inputClassName} /></Field>
                <Field label="Bairro" id="deliveryDistrict"><input id="deliveryDistrict" name="deliveryDistrict" required maxLength={100} placeholder="Bairro" className={inputClassName} /></Field>
                <Field label="Cidade" id="deliveryCity"><input id="deliveryCity" name="deliveryCity" maxLength={100} placeholder="Cidade" className={inputClassName} /></Field>
                <Field label="Referência" id="deliveryReference"><input id="deliveryReference" name="deliveryReference" maxLength={160} placeholder="Ponto de referência" className={inputClassName} /></Field>
                <Field label="Taxa de entrega (R$)" id="deliveryFee"><input id="deliveryFee" name="deliveryFee" inputMode="decimal" value={deliveryFeeInput} onChange={(event) => setDeliveryFeeInput(event.target.value)} placeholder="0,00" className={inputClassName} /></Field>
                <Field label="Motoboy (opcional)" id="courierName"><input id="courierName" name="courierName" maxLength={120} placeholder="Nome do entregador" className={inputClassName} /></Field>
              </>}
              <Field label="Troco para (R$, opcional)" id="changeFor"><input id="changeFor" name="changeFor" inputMode="decimal" value={changeForInput} onChange={(event) => setChangeForInput(event.target.value)} placeholder="Ex.: 100,00" className={inputClassName} /></Field>
              <Field label="Data prevista" id="scheduledDate"><input id="scheduledDate" name="scheduledDate" type="date" required value={scheduledDate} onChange={(event) => setScheduledDate(event.target.value)} className={inputClassName} /></Field>
              <Field label={t("orders.form.scheduledTime")} id="scheduledTime"><input id="scheduledTime" name="scheduledTime" type="time" required value={scheduledTime} onChange={(event) => setScheduledTime(event.target.value)} className={inputClassName} /></Field>
              <Field label="Observações" id="notes" className="sm:col-span-2"><textarea id="notes" name="notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t("orders.form.notesPlaceholder")} className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100" /></Field>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <SectionTitle icon={<PackagePlus className="size-4" />} title={t("orders.form.itemsSection")} description={t("orders.form.itemsHint")} />{builderProducts.length > 0 && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">Item montado ({builderProducts.map((product) => product.name).join(", ")}) é lançada pelo PDV, onde as escolhas do montador são feitas.</p>}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row"><select value={selectedProductId} disabled={loadingOptions || !products.length} onChange={(event) => setSelectedProductId(event.target.value)} className={`${inputClassName} flex-1`}>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {formatCurrency(product.price, locale)} · {product.trackStock ? `${product.stock - product.reservedStock} disp.` : "serviço"}</option>)}</select><button type="button" disabled={!selectedProductId} onClick={addProduct} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-xs font-bold text-orange-700 disabled:opacity-50"><Plus className="size-4" />{t("orders.actions.addItem")}</button></div>
            {items.length ? <div className="mt-4 overflow-hidden rounded-xl border border-slate-200">{items.map((item) => <div key={item.product.id} className="flex flex-col gap-3 border-b border-slate-100 p-3 last:border-0 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{item.product.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{formatCurrency(item.product.price, locale)} por unidade</p></div><div className="flex items-center gap-3"><div className="flex items-center rounded-xl border"><button type="button" onClick={() => changeQuantity(item.product.id, -1)} className="flex size-9 items-center justify-center"><Minus className="size-3.5" /></button><span className="w-8 text-center text-xs font-bold">{item.quantity}</span><button type="button" onClick={() => changeQuantity(item.product.id, 1)} className="flex size-9 items-center justify-center"><Plus className="size-3.5" /></button></div><p className="w-24 text-right text-xs font-black">{formatCurrency(item.product.price * item.quantity, locale)}</p><button type="button" onClick={() => setItems((current) => current.filter((currentItem) => currentItem.product.id !== item.product.id))} aria-label={`Remover ${item.product.name}`} className="flex size-9 items-center justify-center rounded-xl text-red-500 hover:bg-red-50"><Trash2 className="size-3.5" /></button></div></div>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500">{loadingOptions ? "Carregando produtos..." : "Nenhum item adicionado."}</div>}
          </div>
        </div>

        <aside className="xl:sticky xl:top-20"><div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><h2 className="text-sm font-bold text-slate-950">{t("orders.form.summarySection")}</h2><div className="mt-4 space-y-3 border-y border-slate-100 py-4"><div className="flex justify-between text-xs text-slate-500"><span>Itens</span><strong>{items.reduce((sum, item) => sum + item.quantity, 0)}</strong></div><div className="flex justify-between text-xs text-slate-500"><span>Subtotal</span><strong>{formatCurrency(subtotal, locale)}</strong></div>{fulfillment === "DELIVERY" && <div className="flex justify-between text-xs text-slate-500"><span>Taxa de entrega</span><strong>{formatCurrency(deliveryFee, locale)}</strong></div>}<div className="flex justify-between text-xs text-slate-500"><span>Total</span><strong>{formatCurrency(total, locale)}</strong></div></div>{errorMessage && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{errorMessage}</div>}<button type="submit" disabled={loading || loadingOptions} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-4 text-sm font-bold text-white disabled:opacity-60">{loading ? <><LoaderCircle className="size-4 animate-spin" />{t("orders.actions.saving")}</> : <><Save className="size-4" />Salvar pedido</>}</button><p className="mt-3 text-center text-[9px] text-slate-400">{t("orders.form.itemsHint")}</p></div></aside>
      </form>
      {printer.printArea}
    </section>
  );
}

const inputClassName = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-950 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
function Field({ label, id, children, className = "" }: { label: string; id: string; children: ReactNode; className?: string }) { return <div className={className}><label htmlFor={id} className="mb-1.5 block text-xs font-bold text-slate-700">{label}</label>{children}</div>; }
function SectionTitle({ icon, title, description }: { icon: ReactNode; title: string; description: string }) { return <div className="flex items-center gap-3 border-b border-slate-100 pb-4"><div className="flex size-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">{icon}</div><div><h2 className="text-sm font-bold text-slate-950">{title}</h2><p className="mt-0.5 text-[10px] text-slate-400">{description}</p></div></div>; }
function localDateValue() { return brazilDateKey(); }
