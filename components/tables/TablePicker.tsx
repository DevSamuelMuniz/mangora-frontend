"use client";

import { tableDisplayName } from "@/lib/kitchen-ticket";
import type { RestaurantTable } from "@/types/table";

/**
 * Grade visual de mesas para clicar: livre em verde, ocupada em laranja
 * com o total aberto. Usada no PDV e no formulário de pedido — o atendente
 * clica na mesa do cliente (ex.: mesa 6) em vez de digitar o número.
 */
export default function TablePicker({
  tables,
  selectedId,
  onSelect,
  formatCurrency,
  variant = "light",
}: {
  tables: RestaurantTable[];
  selectedId: string | null;
  onSelect: (table: RestaurantTable) => void;
  formatCurrency: (value: number) => string;
  variant?: "light" | "pdv";
}) {
  const active = tables.filter((table) => table.active);
  if (!active.length) return null;
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Mesas do salão">
      {active.map((table) => {
        const occupied = table.status === "OCCUPIED";
        const selected = table.id === selectedId;
        const base =
          variant === "pdv"
            ? selected
              ? "border-orange bg-orange text-white"
              : occupied
                ? "border-orange-400/50 bg-orange-500/10 text-pdv-fg hover:border-orange-400"
                : "border-emerald-400/40 bg-emerald-500/10 text-pdv-fg hover:border-emerald-400"
            : selected
              ? "border-orange-600 bg-orange-600 text-white"
              : occupied
                ? "border-orange-300 bg-orange-50 text-orange-900 hover:border-orange-500"
                : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-emerald-500";
        return (
          <button
            key={table.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(table)}
            className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-2 py-2 text-center transition ${base}`}
          >
            <span className="text-sm font-black leading-tight">{tableDisplayName(table.name)}</span>
            <span className={`text-[10px] font-bold leading-tight ${selected ? "text-white/85" : occupied ? "text-orange-600" : "text-emerald-600"}`}>
              {occupied ? `Ocupada · ${formatCurrency(table.openTotal)}` : "Livre"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
