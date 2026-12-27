"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRightLeft,
  CircleDollarSign,
  LoaderCircle,
  Pencil,
  Plus,
  Printer,
  UtensilsCrossed,
} from "lucide-react";

import { useFormatters } from "@/i18n/provider";
import { useOrders } from "@/features/orders/hooks/useOrders";
import { useCompanySettings, useSaveCompanySettings } from "@/features/settings/hooks/useSettings";
import {
  useCloseTable,
  useCreateTable,
  useCreateTablesBulk,
  useTables,
  useTransferTable,
  useUpdateTable,
} from "@/features/tables/hooks/useTables";
import { KITCHEN_PRINT_FORMATS, tableDisplayName, ticketFromOrder } from "@/lib/kitchen-ticket";
import { KITCHEN_PRINT_HINT, useKitchenTicketPrinter } from "@/components/printing/KitchenTicket";
import { useToast } from "@/components/ui/toast";
import { orderStatusLabels } from "@/types/order";
import { paymentMethodLabels, type PaymentMethod } from "@/types/sale";
import type { KitchenPrintFormat } from "@/types/settings";
import type { RestaurantTable } from "@/types/table";

const paymentMethods = Object.keys(paymentMethodLabels) as PaymentMethod[];
type PanelKind = "close" | "transfer" | "edit";

/**
 * Mesas do salão (só restaurante): grade livre/ocupada com a conta aberta
 * de cada mesa, lançamento pelo PDV, fechamento, transferência/junção,
 * reimpressão de comanda e a configuração da impressão automática.
 */
export default function TablesBoard() {
  const { formatCurrency } = useFormatters();
  const toast = useToast();
  const { data: tables, isLoading, error } = useTables();
  const { data: orders } = useOrders();
  const { data: company } = useCompanySettings();
  const saveSettings = useSaveCompanySettings();
  const createTable = useCreateTable();
  const createBulk = useCreateTablesBulk();
  const updateTable = useUpdateTable();
  const transferTable = useTransferTable();
  const closeTable = useCloseTable();
  const printer = useKitchenTicketPrinter();

  const [now, setNow] = useState(() => new Date());
  const [bulkQuantity, setBulkQuantity] = useState("10");
  const [newName, setNewName] = useState("");
  const [newSeats, setNewSeats] = useState("");
  const [panel, setPanel] = useState<{ tableId: string; kind: PanelKind } | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>("PIX");
  const [targetId, setTargetId] = useState("");
  const [editName, setEditName] = useState("");
  const [editSeats, setEditSeats] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const list = useMemo(
    () => [...(tables ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pt-BR")),
    [tables],
  );
  const active = list.filter((table) => table.active);
  const inactive = list.filter((table) => !table.active);
  const occupied = active.filter((table) => table.status === "OCCUPIED");
  const printFormat: KitchenPrintFormat = company?.kitchenPrintFormat ?? "THERMAL_80";
  const autoPrint = Boolean(company?.kitchenAutoPrint);
  const busy =
    createTable.isPending || createBulk.isPending || updateTable.isPending ||
    transferTable.isPending || closeTable.isPending || saveSettings.isPending;

  function fail(cause: unknown, fallback: string) {
    toast.error(cause instanceof Error ? cause.message : fallback);
  }

  async function handleBulk() {
    const quantity = Number(bulkQuantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 200) {
      return toast.error("Informe uma quantidade de mesas entre 1 e 200.");
    }
    try {
      const created = await createBulk.mutateAsync({ quantity });
      toast.success(`${created.length} mesa(s) cadastrada(s). Já dá para lançar pedido clicando na mesa.`);
    } catch (cause) {
      fail(cause, "Não foi possível cadastrar as mesas.");
    }
  }

  async function handleCreate() {
    const name = newName.trim();
    if (!name) return toast.error("Dê um nome para a mesa (ex.: Mesa 11 ou Varanda 1).");
    const seats = newSeats.trim() ? Number(newSeats) : undefined;
    if (seats !== undefined && (!Number.isInteger(seats) || seats < 1)) {
      return toast.error("Lugares deve ser um número inteiro a partir de 1.");
    }
    try {
      await createTable.mutateAsync({ name, seats });
      setNewName("");
      setNewSeats("");
      toast.success(`${tableDisplayName(name)} cadastrada.`);
    } catch (cause) {
      fail(cause, "Não foi possível cadastrar a mesa.");
    }
  }

  function openPanel(table: RestaurantTable, kind: PanelKind) {
    setPanel((current) =>
      current?.tableId === table.id && current.kind === kind ? null : { tableId: table.id, kind },
    );
    setTargetId("");
    setEditName(table.name);
    setEditSeats(table.seats ? String(table.seats) : "");
  }

  async function handleClose(table: RestaurantTable) {
    try {
      const result = await closeTable.mutateAsync({ id: table.id, paymentMethod: payment });
      setPanel(null);
      toast.success(
        `Conta da ${tableDisplayName(table.name)} fechada: ${formatCurrency(result.total)} em ${paymentMethodLabels[payment]}. Mesa livre.`,
      );
    } catch (cause) {
      fail(cause, "Não foi possível fechar a conta da mesa.");
    }
  }

  async function handleTransfer(table: RestaurantTable) {
    if (!targetId) return toast.error("Escolha a mesa de destino.");
    const target = list.find((item) => item.id === targetId);
    try {
      const result = await transferTable.mutateAsync({ id: table.id, targetTableId: targetId });
      setPanel(null);
      toast.success(
        `${result.moved} pedido(s) movido(s) da ${tableDisplayName(table.name)} para a ${target ? tableDisplayName(target.name) : "outra mesa"}.`,
      );
    } catch (cause) {
      fail(cause, "Não foi possível transferir a mesa.");
    }
  }

  async function handleEdit(table: RestaurantTable) {
    const name = editName.trim();
    if (!name) return toast.error("A mesa precisa de um nome.");
    const seats = editSeats.trim() ? Number(editSeats) : null;
    if (seats !== null && (!Number.isInteger(seats) || seats < 1)) {
      return toast.error("Lugares deve ser um número inteiro a partir de 1.");
    }
    try {
      await updateTable.mutateAsync({ id: table.id, name, seats });
      setPanel(null);
      toast.success("Mesa atualizada.");
    } catch (cause) {
      fail(cause, "Não foi possível atualizar a mesa.");
    }
  }

  async function handleToggleActive(table: RestaurantTable) {
    try {
      await updateTable.mutateAsync({ id: table.id, active: !table.active });
      setPanel(null);
      toast.success(table.active ? `${tableDisplayName(table.name)} desativada.` : `${tableDisplayName(table.name)} reativada.`);
    } catch (cause) {
      fail(cause, "Não foi possível alterar a mesa.");
    }
  }

  function reprint(table: RestaurantTable) {
    const openIds = new Set(table.openOrders.map((order) => order.id));
    const tickets = (orders ?? []).filter((order) => openIds.has(order.id)).map(ticketFromOrder);
    if (!tickets.length) return toast.error("Nenhum pedido aberto para reimprimir nesta mesa.");
    void printer.print(tickets, printFormat);
  }

  async function savePrintSettings(patch: { kitchenAutoPrint?: boolean; kitchenPrintFormat?: KitchenPrintFormat }) {
    try {
      await saveSettings.mutateAsync(patch);
      toast.success("Impressão da comanda atualizada.");
    } catch (cause) {
      fail(cause, "Não foi possível salvar a configuração de impressão.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-orange-600">Restaurante</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-950">
            <UtensilsCrossed className="size-6 text-orange-600" /> Mesas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Cliente sentou, clique na mesa e lance os itens: a comanda sai com o número da mesa.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
          {occupied.length} ocupada(s) · {active.length - occupied.length} livre(s)
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          Não foi possível carregar as mesas. {error.message}
        </p>
      )}

      <details className="group mt-5 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2 text-sm font-black text-slate-950"><Printer className="size-4 text-orange-600" /> Comanda de cozinha automática <span className="font-bold text-slate-500">· {autoPrint ? "ligada" : "desligada"}</span></span><span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span></summary>
      <section aria-label="Impressão automática da comanda" className="border-t border-slate-100 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-black text-slate-950">
              <Printer className="size-4 text-orange-600" /> Comanda de cozinha automática
            </h2>
            <p className="mt-1 max-w-xl text-xs text-slate-500">
              Ao lançar um pedido no PDV ou em Pedidos, a comanda imprime sozinha, sem preço e com a
              mesa bem grande. {KITCHEN_PRINT_HINT}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoPrint}
            disabled={busy || !company}
            onClick={() => void savePrintSettings({ kitchenAutoPrint: !autoPrint })}
            className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-black transition disabled:opacity-50 ${autoPrint ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-slate-200 text-slate-700 hover:bg-slate-50"}`}
          >
            {autoPrint ? "Ligada" : "Desligada"}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Formato do papel da comanda">
          {KITCHEN_PRINT_FORMATS.map((format) => (
            <button
              key={format.value}
              type="button"
              aria-pressed={printFormat === format.value}
              disabled={busy || !company}
              onClick={() => void savePrintSettings({ kitchenPrintFormat: format.value })}
              className={`rounded-xl border px-3 py-2 text-left transition disabled:opacity-50 ${printFormat === format.value ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:bg-slate-50"}`}
            >
              <span className="block text-xs font-black text-slate-900">{format.label}</span>
              <span className="block text-[10px] text-slate-500">{format.hint}</span>
            </button>
          ))}
        </div>
      </section>
      </details>

      <details open={!list.length} className="group mt-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden"><span className="text-sm font-black text-slate-950">Cadastrar mesas</span><span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span></summary>
      <section aria-label="Cadastrar mesas" className="border-t border-slate-100 p-4">
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-xs font-bold text-slate-700">
            Quantidade de mesas
            <input
              type="number"
              min={1}
              max={200}
              value={bulkQuantity}
              onChange={(event) => setBulkQuantity(event.target.value)}
              className="mt-1 block h-11 w-28 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-orange-400"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulk()}
            className="flex h-11 items-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-black text-white transition hover:bg-orange-700 disabled:opacity-50"
          >
            {createBulk.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
            Cadastrar mesas numeradas
          </button>
          <span className="pb-3 text-xs text-slate-400">ou uma mesa com nome próprio:</span>
          <label className="text-xs font-bold text-slate-700">
            Nome
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Ex.: Varanda 1"
              maxLength={60}
              className="mt-1 block h-11 w-44 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-orange-400"
            />
          </label>
          <label className="text-xs font-bold text-slate-700">
            Lugares
            <input
              type="number"
              min={1}
              value={newSeats}
              onChange={(event) => setNewSeats(event.target.value)}
              placeholder="4"
              className="mt-1 block h-11 w-20 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-orange-400"
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreate()}
            className="flex h-11 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-4 text-sm font-black text-orange-700 transition hover:bg-orange-100 disabled:opacity-50"
          >
            <Plus className="size-4" /> Adicionar mesa
          </button>
        </div>
      </section>
      </details>

      {isLoading && <p className="mt-6 text-sm text-slate-400">Carregando mesas…</p>}

      {!isLoading && !list.length && (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <UtensilsCrossed className="mx-auto size-8 text-orange-500" />
          <h2 className="mt-3 text-lg font-black text-slate-950">Cadastre suas mesas</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Informe quantas mesas o salão tem (ex.: 10) e clique em “Cadastrar mesas numeradas”.
            Depois é só clicar na mesa do cliente para lançar os itens e a comanda sair com o número dela.
          </p>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {active.map((table) => {
          const isOccupied = table.status === "OCCUPIED";
          const minutes = table.openedAt
            ? Math.max(0, Math.floor((now.getTime() - new Date(table.openedAt).getTime()) / 60_000))
            : null;
          const tablePanel = panel?.tableId === table.id ? panel.kind : null;
          return (
            <article
              key={table.id}
              className={`rounded-2xl border-2 bg-white p-4 shadow-sm ${isOccupied ? "border-orange-300" : "border-emerald-200"}`}
            >
              <header className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-black text-slate-950">{tableDisplayName(table.name)}</h2>
                  <p className="text-xs text-slate-500">
                    {table.seats ? `${table.seats} lugares · ` : ""}
                    {isOccupied ? `ocupada há ${minutes ?? 0} min` : "pronta para o próximo cliente"}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-black ${isOccupied ? "bg-orange-100 text-orange-700" : "bg-emerald-50 text-emerald-700"}`}>
                  {isOccupied ? "Ocupada" : "Livre"}
                </span>
              </header>

              {isOccupied && (
                <>
                  <p className="mt-3 text-2xl font-black text-slate-950">{formatCurrency(table.openTotal)}</p>
                  <ul className="mt-2 space-y-1.5">
                    {table.openOrders.map((order) => (
                      <li key={order.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                        <span className="min-w-0">
                          <strong className="text-slate-900">{order.code}</strong>{" "}
                          <span className="text-slate-500">
                            {order.customerName} · {order.itemsCount} item(ns) · {orderStatusLabels[order.status]}
                          </span>
                        </span>
                        <strong className="shrink-0 text-slate-900">{formatCurrency(order.total)}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/pdv?mesa=${table.id}`}
                  className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3 text-sm font-black text-white transition hover:bg-orange-700"
                >
                  <Plus className="size-4" /> Lançar itens
                </Link>
                {isOccupied && (
                  <>
                    <button type="button" onClick={() => openPanel(table, "close")} className="flex h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-sm font-black text-white transition hover:bg-emerald-700">
                      <CircleDollarSign className="size-4" /> Fechar conta
                    </button>
                    <button type="button" onClick={() => reprint(table)} className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                      <Printer className="size-4" /> Comandas
                    </button>
                    <button type="button" onClick={() => openPanel(table, "transfer")} className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                      <ArrowRightLeft className="size-4" /> Transferir
                    </button>
                  </>
                )}
                <button type="button" onClick={() => openPanel(table, "edit")} className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                  <Pencil className="size-4" /> Editar
                </button>
              </div>

              {tablePanel === "close" && (
                <div className="mt-3 rounded-xl bg-emerald-50 p-3">
                  <p className="text-xs font-bold text-emerald-900">
                    Fechar {formatCurrency(table.openTotal)} da {tableDisplayName(table.name)} — os pedidos
                    viram venda e a mesa fica livre.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <select
                      aria-label="Forma de pagamento"
                      value={payment}
                      onChange={(event) => setPayment(event.target.value as PaymentMethod)}
                      className="h-11 flex-1 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-bold"
                    >
                      {paymentMethods.map((method) => (
                        <option key={method} value={method}>{paymentMethodLabels[method]}</option>
                      ))}
                    </select>
                    <button type="button" disabled={busy} onClick={() => void handleClose(table)} className="h-11 rounded-xl bg-emerald-600 px-4 text-sm font-black text-white disabled:opacity-50">
                      Confirmar
                    </button>
                  </div>
                </div>
              )}

              {tablePanel === "transfer" && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3">
                  <p className="text-xs font-bold text-slate-700">
                    Mover os pedidos abertos para outra mesa (junta as contas se ela já estiver ocupada).
                  </p>
                  <div className="mt-2 flex gap-2">
                    <select
                      aria-label="Mesa de destino"
                      value={targetId}
                      onChange={(event) => setTargetId(event.target.value)}
                      className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold"
                    >
                      <option value="">Escolha a mesa…</option>
                      {active.filter((item) => item.id !== table.id).map((item) => (
                        <option key={item.id} value={item.id}>
                          {tableDisplayName(item.name)} — {item.status === "OCCUPIED" ? `ocupada (${formatCurrency(item.openTotal)})` : "livre"}
                        </option>
                      ))}
                    </select>
                    <button type="button" disabled={busy || !targetId} onClick={() => void handleTransfer(table)} className="h-11 rounded-xl bg-orange-600 px-4 text-sm font-black text-white disabled:opacity-50">
                      Mover
                    </button>
                  </div>
                </div>
              )}

              {tablePanel === "edit" && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3">
                  <div className="flex flex-wrap gap-2">
                    <input
                      aria-label="Nome da mesa"
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      maxLength={60}
                      className="h-11 min-w-36 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    />
                    <input
                      aria-label="Lugares"
                      type="number"
                      min={1}
                      value={editSeats}
                      onChange={(event) => setEditSeats(event.target.value)}
                      placeholder="Lugares"
                      className="h-11 w-24 rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    />
                    <button type="button" disabled={busy} onClick={() => void handleEdit(table)} className="h-11 rounded-xl bg-orange-600 px-4 text-sm font-black text-white disabled:opacity-50">
                      Salvar
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busy || isOccupied}
                    onClick={() => void handleToggleActive(table)}
                    className="mt-2 text-xs font-bold text-red-600 underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
                  >
                    {isOccupied ? "Feche a conta para desativar esta mesa" : "Desativar mesa"}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {inactive.length > 0 && (
        <section aria-label="Mesas desativadas" className="mt-6">
          <h2 className="text-sm font-black text-slate-500">Desativadas</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {inactive.map((table) => (
              <span key={table.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-500">
                {tableDisplayName(table.name)}
                <button type="button" disabled={busy} onClick={() => void handleToggleActive(table)} className="text-xs font-black text-emerald-700 underline disabled:opacity-50">
                  Reativar
                </button>
              </span>
            ))}
          </div>
        </section>
      )}

      {printer.printArea}
    </div>
  );
}
