"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";

import { useFormatters } from "@/i18n/provider";
import {
  BUILDER_KIND_META,
  missingGroups,
  previewOptionPrice,
  type OptionSelection,
} from "@/lib/item-builder";
import type { OptionBuilderCatalog, OptionBuilderKind } from "@/types/item-builder";

type ItemBuilderModalProps = {
  productName: string;
  basePrice: number;
  kind: OptionBuilderKind;
  catalog: OptionBuilderCatalog;
  initial: OptionSelection;
  onConfirm: (selection: OptionSelection) => void;
  onClose: () => void;
};

/**
 * Montador generalizado do PDV (hambúrguer, sushi, almoço, genérico):
 * grupos de opções na ordem do cardápio, escolha única ou múltipla com
 * mínimo/máximo, observações rápidas e preço ao vivo (base + acréscimos).
 * Quem congela o preço é o backend, a partir do catálogo da loja.
 */
export default function ItemBuilderModal({
  productName,
  basePrice,
  kind,
  catalog,
  initial,
  onConfirm,
  onClose,
}: ItemBuilderModalProps) {
  const { formatCurrency } = useFormatters();
  const [selection, setSelection] = useState<OptionSelection>(initial);
  const groups = useMemo(
    () => catalog.groups.filter((group) => group.active),
    [catalog],
  );
  const preview = previewOptionPrice(catalog, basePrice, selection);
  const missing = missingGroups(catalog, selection);
  const valid = preview !== null && selection.quantity >= 1;
  const meta = BUILDER_KIND_META[kind];

  function toggleOption(groupId: string, optionId: string, single: boolean, maxSelect: number) {
    setSelection((current) => {
      const chosen = current.selections[groupId] ?? [];
      const next = single
        ? [optionId]
        : chosen.includes(optionId)
          ? chosen.filter((id) => id !== optionId)
          : chosen.length >= maxSelect
            ? [...chosen.slice(1), optionId]
            : [...chosen, optionId];
      return { ...current, selections: { ...current.selections, [groupId]: next } };
    });
  }

  const chip = (active: boolean) =>
    `rounded-xl border-2 px-3 py-2 text-left text-sm font-bold transition ${
      active
        ? "border-orange bg-orange/15 text-pdv-fg"
        : "border-pdv-line bg-pdv-field text-pdv-fg/70 hover:border-pdv-gold/60"
    }`;
  const sectionTitle = "font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/60";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Montar ${productName}`}>
      <div className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-pdv-panel text-pdv-fg shadow-2xl sm:rounded-3xl">
        <header className="flex items-center justify-between gap-3 border-b border-pdv-line px-5 py-4">
          <div>
            <h2 className="font-[family-name:var(--font-bricolage)] text-xl font-black">
              Montar {meta.short.toLocaleLowerCase("pt-BR")}
            </h2>
            <p className="text-xs text-pdv-fg/60">
              {productName} · base {formatCurrency(basePrice)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar montador" className="flex size-10 items-center justify-center rounded-xl bg-pdv-line hover:brightness-125">
            <X className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {!groups.length ? (
            <p className="rounded-2xl bg-pdv-field p-4 text-sm text-pdv-fg/80">
              O montador de {meta.label.toLocaleLowerCase("pt-BR")} ainda não tem grupos de
              opções. Configure em Cardápio → Montador → {meta.label} (dá para aplicar o
              modelo pronto) para vender este item montado.
            </p>
          ) : (
            <>
              {groups.map((group, index) => {
                const chosen = selection.selections[group.id] ?? [];
                const single = group.selectionType === "SINGLE";
                const rule = single
                  ? "escolha 1"
                  : group.minSelect > 0
                    ? `escolha de ${group.minSelect} a ${group.maxSelect}`
                    : `até ${group.maxSelect}, se quiser`;
                return (
                  <section key={group.id} className="space-y-2">
                    <h3 className={sectionTitle}>
                      {index + 1} · {group.name}{" "}
                      <span className="normal-case tracking-normal text-pdv-fg/40">({rule})</span>
                      {chosen.length < group.minSelect && (
                        <span className="ml-2 text-orange">obrigatório</span>
                      )}
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {group.options.filter((option) => option.active).map((option) => {
                        const active = chosen.includes(option.id);
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleOption(group.id, option.id, single, group.maxSelect)}
                            className={chip(active)}
                          >
                            {option.name}{" "}
                            <span className="font-mono text-xs text-pdv-gold">
                              {option.price > 0 ? `+${formatCurrency(option.price)}` : "incluso"}
                            </span>
                          </button>
                        );
                      })}
                      {!group.options.some((option) => option.active) && (
                        <p className="text-xs text-pdv-fg/60">Nenhuma opção ativa neste grupo.</p>
                      )}
                    </div>
                  </section>
                );
              })}

              <section className="space-y-2">
                <h3 className={sectionTitle}>{groups.length + 1} · Observações</h3>
                <div className="flex flex-wrap gap-2">
                  {catalog.quickNotes.filter((note) => note.active).map((note) => {
                    const active = selection.quickNoteIds.includes(note.id);
                    return (
                      <button
                        key={note.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setSelection((c) => ({
                            ...c,
                            quickNoteIds: active
                              ? c.quickNoteIds.filter((id) => id !== note.id)
                              : [...c.quickNoteIds, note.id],
                          }))
                        }
                        className={chip(active)}
                      >
                        {note.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={selection.note}
                  maxLength={500}
                  onChange={(event) => setSelection((c) => ({ ...c, note: event.target.value }))}
                  placeholder="Outra observação para a cozinha"
                  aria-label="Observação livre"
                  className="h-11 w-full rounded-xl border border-pdv-line bg-pdv-field px-3 text-sm text-pdv-fg outline-none focus:border-orange"
                />
              </section>

              <section className="flex items-center justify-between gap-3">
                <h3 className={sectionTitle}>{groups.length + 2} · Quantidade</h3>
                <div className="flex items-center gap-2">
                  <button type="button" aria-label="Diminuir quantidade" onClick={() => setSelection((c) => ({ ...c, quantity: Math.max(1, c.quantity - 1) }))} className="flex size-10 items-center justify-center rounded-xl bg-pdv-line hover:brightness-125">
                    <Minus className="size-4" />
                  </button>
                  <span className="w-10 text-center font-[family-name:var(--font-bricolage)] text-xl font-black">{selection.quantity}</span>
                  <button type="button" aria-label="Aumentar quantidade" onClick={() => setSelection((c) => ({ ...c, quantity: Math.min(99, c.quantity + 1) }))} className="flex size-10 items-center justify-center rounded-xl bg-pdv-line hover:brightness-125">
                    <Plus className="size-4" />
                  </button>
                </div>
              </section>
            </>
          )}
        </div>

        <footer className="flex items-center gap-3 border-t border-pdv-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] uppercase tracking-wider text-pdv-fg/50">
              {preview
                ? `base ${formatCurrency(preview.basePrice)} · opções ${formatCurrency(preview.optionsTotal)}`
                : missing.length
                  ? `falta escolher: ${missing.map((group) => group.name).join(", ")}`
                  : "configure os grupos no cardápio"}
            </p>
            <strong className="font-[family-name:var(--font-bricolage)] text-3xl font-black text-pdv-gold">
              {preview ? formatCurrency(preview.unitPrice * selection.quantity) : "—"}
            </strong>
          </div>
          <button type="button" onClick={onClose} className="h-12 rounded-2xl border border-pdv-line px-4 text-sm font-bold text-pdv-fg/80 hover:bg-pdv-line">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!valid}
            onClick={() => onConfirm(selection)}
            className="h-12 rounded-2xl bg-orange px-5 font-[family-name:var(--font-bricolage)] text-base font-black text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Adicionar ao pedido
          </button>
        </footer>
      </div>
    </div>
  );
}
