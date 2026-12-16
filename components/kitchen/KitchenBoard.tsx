"use client";

import { useEffect, useState } from "react";
import { ChefHat, Printer } from "lucide-react";

import { useKitchenQueue, useOrderStatus } from "@/features/orders/hooks/useOrders";
import {
  KITCHEN_COLUMNS,
  groupKitchenQueue,
  isKitchenLate,
  kitchenItemLines,
  nextKitchenStatus,
  waitingMinutes,
} from "@/lib/kitchen";
import { orderFulfillmentDetail } from "@/lib/order-fulfillment";
import { fulfillmentLabels, type Order } from "@/types/order";

/**
 * Cozinha/KDS: a mesma fila da comanda, em colunas grandes para ler de
 * longe. Sem preço — a cozinha só precisa de item, composição e destino.
 * A comanda imprimível sai daqui (impressora do navegador, papel estreito).
 */
export default function KitchenBoard() {
  const { data: orders, isLoading, error } = useKitchenQueue();
  const orderStatus = useOrderStatus();
  const [now, setNow] = useState(() => new Date());
  const [printing, setPrinting] = useState<Order | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!printing) return;
    const timer = setTimeout(() => {
      window.print();
      setPrinting(null);
    }, 50);
    return () => clearTimeout(timer);
  }, [printing]);

  const groups = groupKitchenQueue(orders ?? []);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-orange-600">Restaurante</p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-slate-950">
            <ChefHat className="size-6 text-orange-600" /> Cozinha
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Fila de preparo em tempo real. Comece, marque pronto e imprima a comanda quando precisar.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
          {(orders ?? []).length} pedido(s) na fila
        </span>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 print:hidden">
          Não foi possível carregar a fila da cozinha. {error.message}
        </p>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-3 print:hidden">
        {KITCHEN_COLUMNS.map((column) => (
          <section key={column.status} aria-label={column.label} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
            <h2 className="flex items-center justify-between px-1 text-sm font-black uppercase tracking-wide text-slate-700">
              {column.label}
              <span className="rounded-full bg-white px-2 py-0.5 text-xs font-black text-slate-600">
                {groups[column.status].length}
              </span>
            </h2>
            <div className="mt-3 space-y-3">
              {isLoading && <p className="px-1 text-sm text-slate-400">Carregando fila…</p>}
              {!isLoading && groups[column.status].length === 0 && (
                <p className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-sm text-slate-400">
                  Nenhum pedido aqui.
                </p>
              )}
              {groups[column.status].map((order) => {
                const next = nextKitchenStatus(order.status);
                const detail = orderFulfillmentDetail(order);
                const late = isKitchenLate(order, now);
                return (
                  <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <header className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-lg font-black text-slate-950">#{order.number}</p>
                        <p className="text-xs font-bold text-slate-500">
                          {fulfillmentLabels[order.fulfillment]}
                          {detail ? ` · ${detail}` : ""}
                        </p>
                        <p className="text-xs text-slate-500">{order.customerName}</p>
                      </div>
                      <span className={`rounded-full px-2 py-1 text-xs font-black ${late ? "bg-red-100 text-red-700" : "bg-orange-50 text-orange-700"}`}>
                        {waitingMinutes(order, now)} min
                      </span>
                    </header>
                    <ul className="mt-3 space-y-2">
                      {kitchenItemLines(order).map((lines, index) => (
                        <li key={index} className="rounded-lg bg-slate-50 px-3 py-2">
                          <p className="text-sm font-black text-slate-900">{lines[0]}</p>
                          {lines.slice(1).map((line) => (
                            <p key={line} className="text-sm font-semibold text-slate-600">{line}</p>
                          ))}
                        </li>
                      ))}
                    </ul>
                    {order.notes && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">{order.notes}</p>
                    )}
                    <div className="mt-3 flex gap-2">
                      {next && column.action && (
                        <button
                          type="button"
                          disabled={orderStatus.isPending}
                          onClick={() => orderStatus.mutate({ id: order.id, status: next })}
                          className="h-11 flex-1 rounded-xl bg-orange-600 text-sm font-black text-white transition hover:bg-orange-700 disabled:opacity-60"
                        >
                          {column.action}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPrinting(order)}
                        className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        <Printer className="size-4" /> Comanda
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {printing && (
        <div className="hidden print:block" aria-hidden>
          <div style={{ fontFamily: "monospace", width: "72mm", color: "#000" }}>
            <p style={{ fontSize: 20, fontWeight: 900 }}>COMANDA #{printing.number}</p>
            <p>{fulfillmentLabels[printing.fulfillment]}{orderFulfillmentDetail(printing) ? ` · ${orderFulfillmentDetail(printing)}` : ""}</p>
            <p>{printing.customerName}</p>
            <hr />
            {kitchenItemLines(printing).map((lines, index) => (
              <div key={index} style={{ marginBottom: 8 }}>
                <p style={{ fontSize: 16, fontWeight: 900 }}>{lines[0]}</p>
                {lines.slice(1).map((line) => <p key={line}>{line}</p>)}
              </div>
            ))}
            {printing.notes && <p style={{ fontWeight: 900 }}>{printing.notes}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
