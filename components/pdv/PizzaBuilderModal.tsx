"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, X } from "lucide-react";

import { useFormatters } from "@/i18n/provider";
import {
  crustsForSize,
  flavorsForSize,
  previewPizzaPrice,
  type PizzaSelection,
} from "@/lib/pizza-builder";
import type { PizzaCatalog, PizzaExtraScope } from "@/types/pizza-builder";

type PizzaBuilderModalProps = {
  productName: string;
  catalog: PizzaCatalog;
  initial: PizzaSelection;
  onConfirm: (selection: PizzaSelection) => void;
  onClose: () => void;
};

/**
 * Montador de pizza do PDV: tamanho → sabor(es) inteira/meio a meio → borda
 * → adicionais (inteira ou por metade) → observações → quantidade. O preço
 * exibido espelha a regra do servidor; quem congela é o backend na venda.
 */
export default function PizzaBuilderModal({
  productName,
  catalog,
  initial,
  onConfirm,
  onClose,
}: PizzaBuilderModalProps) {
  const { formatCurrency } = useFormatters();
  const [selection, setSelection] = useState<PizzaSelection>(initial);
  const [halfMode, setHalfMode] = useState(initial.flavorIds.length === 2);

  const flavors = useMemo(
    () => flavorsForSize(catalog, selection.sizeId),
    [catalog, selection.sizeId],
  );
  const crusts = useMemo(
    () => crustsForSize(catalog, selection.sizeId),
    [catalog, selection.sizeId],
  );
  const preview = previewPizzaPrice(catalog, selection);
  const valid =
    preview !== null &&
    selection.flavorIds.length === (halfMode ? 2 : 1) &&
    selection.quantity >= 1;
  const catalogEmpty = !catalog.sizes.length || !catalog.flavors.length;

  function chooseSize(sizeId: string) {
    setSelection((current) => {
      const validFlavors = new Set(flavorsForSize(catalog, sizeId).map((flavor) => flavor.id));
      const validCrusts = new Set(crustsForSize(catalog, sizeId).map((crust) => crust.id));
      return {
        ...current,
        sizeId,
        flavorIds: current.flavorIds.filter((id) => validFlavors.has(id)),
        crustId: current.crustId && validCrusts.has(current.crustId) ? current.crustId : null,
      };
    });
  }

  function chooseMode(half: boolean) {
    setHalfMode(half);
    setSelection((current) => ({
      ...current,
      flavorIds: half ? current.flavorIds.slice(0, 2) : current.flavorIds.slice(0, 1),
      extras: half
        ? current.extras
        : current.extras.map((extra) => ({ ...extra, scope: "WHOLE" as PizzaExtraScope })),
    }));
  }

  function toggleFlavor(flavorId: string) {
    setSelection((current) => {
      if (!halfMode) return { ...current, flavorIds: [flavorId] };
      if (current.flavorIds.includes(flavorId)) {
        return { ...current, flavorIds: current.flavorIds.filter((id) => id !== flavorId) };
      }
      if (current.flavorIds.length >= 2) {
        return { ...current, flavorIds: [current.flavorIds[1], flavorId] };
      }
      return { ...current, flavorIds: [...current.flavorIds, flavorId] };
    });
  }

  function setExtraScope(extraId: string, scope: PizzaExtraScope | null) {
    setSelection((current) => ({
      ...current,
      extras:
        scope === null
          ? current.extras.filter((extra) => extra.extraId !== extraId)
          : [
              ...current.extras.filter((extra) => extra.extraId !== extraId),
              { extraId, scope },
            ],
    }));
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
            <h2 className="font-[family-name:var(--font-bricolage)] text-xl font-black">Montar pizza</h2>
            <p className="text-xs text-pdv-fg/60">{productName}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar montador" className="flex size-10 items-center justify-center rounded-xl bg-pdv-line hover:brightness-125">
            <X className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {catalogEmpty ? (
            <p className="rounded-2xl bg-pdv-field p-4 text-sm text-pdv-fg/80">
              O cardápio do montador ainda está vazio. Cadastre tamanhos e sabores em
              Produtos → Montador de pizza para vender pizza montada.
            </p>
          ) : (
            <>
              <section className="space-y-2">
                <h3 className={sectionTitle}>1 · Tamanho</h3>
                <div className="flex flex-wrap gap-2">
                  {catalog.sizes.filter((size) => size.active).map((size) => (
                    <button key={size.id} type="button" onClick={() => chooseSize(size.id)} className={chip(selection.sizeId === size.id)} aria-pressed={selection.sizeId === size.id}>
                      {size.name}
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className={sectionTitle}>2 · Sabor</h3>
                <div className="flex gap-2" role="radiogroup" aria-label="Inteira ou meio a meio">
                  <button type="button" role="radio" aria-checked={!halfMode} onClick={() => chooseMode(false)} className={chip(!halfMode)}>Inteira</button>
                  <button type="button" role="radio" aria-checked={halfMode} onClick={() => chooseMode(true)} className={chip(halfMode)}>Meio a meio</button>
                  <span className="self-center text-xs text-pdv-fg/50">
                    {catalog.halfPriceRule === "AVERAGE" ? "preço pela média dos sabores" : "preço pelo maior sabor"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {flavors.map((flavor) => {
                    const price = flavor.prices.find((item) => item.sizeId === selection.sizeId)?.price;
                    const index = selection.flavorIds.indexOf(flavor.id);
                    return (
                      <button key={flavor.id} type="button" onClick={() => toggleFlavor(flavor.id)} className={chip(index >= 0)} aria-pressed={index >= 0}>
                        <span className="block">{halfMode && index >= 0 ? `${index + 1}ª metade · ` : ""}{flavor.name}</span>
                        <span className="font-mono text-xs text-pdv-gold">{price !== undefined ? formatCurrency(price) : ""}</span>
                      </button>
                    );
                  })}
                </div>
                {!flavors.length && <p className="text-xs text-pdv-fg/60">Nenhum sabor com preço neste tamanho.</p>}
              </section>

              <section className="space-y-2">
                <h3 className={sectionTitle}>3 · Borda</h3>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setSelection((c) => ({ ...c, crustId: null }))} className={chip(selection.crustId === null)} aria-pressed={selection.crustId === null}>
                    Sem borda
                  </button>
                  {crusts.map((crust) => {
                    const price = crust.prices.find((item) => item.sizeId === selection.sizeId)?.price;
                    return (
                      <button key={crust.id} type="button" onClick={() => setSelection((c) => ({ ...c, crustId: crust.id }))} className={chip(selection.crustId === crust.id)} aria-pressed={selection.crustId === crust.id}>
                        {crust.name} <span className="font-mono text-xs text-pdv-gold">+{price !== undefined ? formatCurrency(price) : ""}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {catalog.extras.some((extra) => extra.active) && (
                <section className="space-y-2">
                  <h3 className={sectionTitle}>4 · Adicionais</h3>
                  <div className="space-y-2">
                    {catalog.extras.filter((extra) => extra.active).map((extra) => {
                      const current = selection.extras.find((item) => item.extraId === extra.id);
                      const scopes: { scope: PizzaExtraScope; label: string }[] =
                        halfMode && extra.allowHalf
                          ? [
                              { scope: "WHOLE", label: "Inteira" },
                              { scope: "FIRST_HALF", label: "1ª metade" },
                              { scope: "SECOND_HALF", label: "2ª metade" },
                            ]
                          : [{ scope: "WHOLE", label: "Adicionar" }];
                      return (
                        <div key={extra.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-pdv-field px-3 py-2">
                          <span className="min-w-32 flex-1 text-sm font-bold">
                            {extra.name}{" "}
                            <span className="font-mono text-xs text-pdv-gold">+{formatCurrency(extra.price)}</span>
                            {halfMode && extra.allowHalf && (
                              <span className="block text-[11px] font-normal text-pdv-fg/50">numa metade: +{formatCurrency(Math.round(extra.price * 50) / 100)}</span>
                            )}
                          </span>
                          {scopes.map(({ scope, label }) => (
                            <button
                              key={scope}
                              type="button"
                              aria-pressed={current?.scope === scope}
                              onClick={() => setExtraScope(extra.id, current?.scope === scope ? null : scope)}
                              className={chip(current?.scope === scope)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="space-y-2">
                <h3 className={sectionTitle}>5 · Observações</h3>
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
                  placeholder="Outra observação (ex.: tirar a azeitona de uma metade)"
                  aria-label="Observação livre"
                  className="h-11 w-full rounded-xl border border-pdv-line bg-pdv-field px-3 text-sm text-pdv-fg outline-none focus:border-orange"
                />
              </section>

              <section className="flex items-center justify-between gap-3">
                <h3 className={sectionTitle}>6 · Quantidade</h3>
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
              {preview ? `base ${formatCurrency(preview.basePrice)} · borda ${formatCurrency(preview.crustPrice)} · adicionais ${formatCurrency(preview.extrasTotal)}` : "escolha tamanho e sabor"}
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
