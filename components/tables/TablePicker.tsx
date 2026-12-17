"use client";

import { tableDisplayName } from "@/lib/kitchen-ticket";
import type { RestaurantTable } from "@/types/table";

/**
 * Desenho de mesa de madeira (tampo marrom, pés e cadeiras nas laterais).
 * É o ícone que o atendente reconhece de relance no salão; o número/nome
 * vai em cima dele, como a plaquinha sobre a mesa de verdade.
 */
function TableIcon({ className = "h-6 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 30" className={className} aria-hidden="true" focusable="false">
      {/* cadeiras */}
      <rect x="1" y="9" width="4" height="12" rx="2" fill="#7c4a21" />
      <rect x="39" y="9" width="4" height="12" rx="2" fill="#7c4a21" />
      {/* tampo */}
      <rect x="6" y="7" width="32" height="6" rx="3" fill="#a9713b" />
      <rect x="6" y="7" width="32" height="2.5" rx="1.25" fill="#c08447" />
      {/* pés */}
      <rect x="10" y="13" width="3.5" height="13" rx="1" fill="#6f4420" />
      <rect x="30.5" y="13" width="3.5" height="13" rx="1" fill="#6f4420" />
      <rect x="10" y="21" width="24" height="2.5" rx="1.25" fill="#7c4a21" />
    </svg>
  );
}

/** Rótulo curto sobre o ícone: número puro quando a mesa é numerada. */
function shortLabel(name: string): string {
  const clean = name.trim();
  const numbered = clean.match(/^(?:mesa\s*)?(\d+)$/i);
  return numbered ? numbered[1] : clean;
}

/**
 * Grade visual de mesas para clicar: ícone de mesa marrom com o
 * número/nome em cima, livre em verde, ocupada em laranja com o total
 * aberto. No PDV os cards são compactos (5 por linha) para a grade não
 * espremer o carrinho da coluna central; no formulário de pedido o
 * card é maior, com o nome completo.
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
  const pdv = variant === "pdv";
  return (
    <div
      className={pdv ? "grid grid-cols-5 gap-1.5" : "grid grid-cols-3 gap-2 sm:grid-cols-4"}
      role="group"
      aria-label="Mesas do salão"
    >
      {active.map((table) => {
        const occupied = table.status === "OCCUPIED";
        const selected = table.id === selectedId;
        const base = pdv
          ? selected
            ? "border-orange bg-orange/15 text-pdv-fg ring-2 ring-orange"
            : occupied
              ? "border-orange-400/50 bg-orange-500/10 text-pdv-fg hover:border-orange-400"
              : "border-emerald-400/40 bg-emerald-500/10 text-pdv-fg hover:border-emerald-400"
          : selected
            ? "border-orange-600 bg-orange-50 text-orange-900 ring-2 ring-orange-500"
            : occupied
              ? "border-orange-300 bg-orange-50 text-orange-900 hover:border-orange-500"
              : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-emerald-500";
        return (
          <button
            key={table.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${tableDisplayName(table.name)} — ${occupied ? `ocupada, ${formatCurrency(table.openTotal)} em aberto` : "livre"}`}
            title={tableDisplayName(table.name)}
            onClick={() => onSelect(table)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 text-center transition ${
              pdv ? "min-h-[54px] px-1 py-1" : "min-h-20 px-2 py-2"
            } ${base}`}
          >
            <span className={`max-w-full truncate font-black leading-none ${pdv ? "text-[13px]" : "text-sm"}`}>
              {pdv ? shortLabel(table.name) : tableDisplayName(table.name)}
            </span>
            <TableIcon className={pdv ? "h-[22px] w-8" : "h-7 w-10"} />
            <span
              className={`flex max-w-full items-center gap-1 truncate font-bold leading-none ${
                pdv ? "text-[9px]" : "text-[10px]"
              } ${occupied ? "text-orange-600" : "text-emerald-600"}`}
            >
              <span className={`size-1.5 shrink-0 rounded-full ${occupied ? "bg-orange-500" : "bg-emerald-500"}`} aria-hidden="true" />
              {occupied ? formatCurrency(table.openTotal) : "Livre"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
