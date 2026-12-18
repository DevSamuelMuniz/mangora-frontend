"use client";

import { FormEvent, useMemo, useState } from "react";
import { LoaderCircle, Pizza } from "lucide-react";

import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import {
  usePizzaCatalog,
  useSavePizzaCrust,
  useSavePizzaExtra,
  useSavePizzaFlavor,
  useSavePizzaQuickNote,
  useSavePizzaSize,
  useUpdateHalfPriceRule,
} from "@/features/pizza-builder/hooks/usePizzaBuilder";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import { parseCurrency } from "@/lib/format";
import type { HalfPriceRule, PizzaSizePrice } from "@/types/pizza-builder";

/**
 * Cadastro do cardápio do montador (tamanhos, sabores e bordas com preço por
 * tamanho, adicionais e observações rápidas). Só aparece para restaurante
 * com o módulo ligado; mercado e demais segmentos não veem nada disto.
 */
export default function PizzaCatalogSettings({ embedded = false }: { embedded?: boolean } = {}) {
  const { data: company } = useCompanySettings();
  const segment = normalizeSegment(company?.presetSegment ?? company?.segment);
  const modules = useMemo(
    () => resolveModules(segment, company?.modules),
    [segment, company?.modules],
  );
  const enabled = Boolean(company) && segment === "RESTAURANT" && modules.has("pizzaBuilder");
  const { data: catalog, isLoading, error } = usePizzaCatalog(enabled, true);
  const saveSize = useSavePizzaSize();
  const saveFlavor = useSavePizzaFlavor();
  const saveCrust = useSavePizzaCrust();
  const saveExtra = useSavePizzaExtra();
  const saveQuickNote = useSavePizzaQuickNote();
  const updateRule = useUpdateHalfPriceRule();
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");

  if (!enabled) return null;

  async function run(action: () => Promise<unknown>, success: string) {
    setFormError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Não foi possível salvar.");
    }
  }

  const priceInputs = (form: FormData): PizzaSizePrice[] =>
    (catalog?.sizes ?? [])
      .map((size) => ({ sizeId: size.id, price: parseCurrency(String(form.get(`price-${size.id}`) ?? "")) }))
      .filter((item) => Number.isFinite(item.price) && item.price >= 0 && String(form.get(`price-${item.sizeId}`) ?? "") !== "");

  function submitSize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) return;
    void run(() => saveSize.mutateAsync({ name, sortOrder: catalog?.sizes.length ?? 0 }), "Tamanho salvo.");
    event.currentTarget.reset();
  }

  function submitFlavor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (name.length < 2) return;
    void run(
      () => saveFlavor.mutateAsync({ name, prices: priceInputs(form), sortOrder: catalog?.flavors.length ?? 0 }),
      "Sabor salvo.",
    );
    event.currentTarget.reset();
  }

  function submitCrust(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (name.length < 2) return;
    void run(
      () => saveCrust.mutateAsync({ name, prices: priceInputs(form), sortOrder: catalog?.crusts.length ?? 0 }),
      "Borda salva.",
    );
    event.currentTarget.reset();
  }

  function submitExtra(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const price = parseCurrency(String(form.get("price") ?? ""));
    if (name.length < 2 || !Number.isFinite(price) || price < 0) return;
    void run(
      () =>
        saveExtra.mutateAsync({
          name,
          price,
          allowHalf: form.get("allowHalf") === "on",
          sortOrder: catalog?.extras.length ?? 0,
        }),
      "Adicional salvo.",
    );
    event.currentTarget.reset();
  }

  function submitQuickNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const label = String(form.get("label") ?? "").trim();
    if (label.length < 2) return;
    void run(
      () => saveQuickNote.mutateAsync({ label, sortOrder: catalog?.quickNotes.length ?? 0 }),
      "Observação salva.",
    );
    event.currentTarget.reset();
  }

  const inputClass =
    "h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
  const buttonClass =
    "h-10 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white transition hover:bg-orange-500 disabled:opacity-50";
  const toggleClass = "text-[11px] font-bold text-orange-600 hover:underline";

  return (
    <section className={embedded ? "p-4 sm:p-5" : "mx-auto mt-6 max-w-6xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"} aria-label="Montador de pizza">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
            <Pizza className="size-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-950">Montador de pizza</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Tamanhos, sabores, bordas, adicionais e observações que o PDV usa para montar a pizza.
              Marque o produto como tipo “Pizza” no cadastro dele para abrir este montador no caixa.
            </p>
          </div>
        </div>
        {catalog && (
          <label className="text-xs font-bold text-slate-700">
            Meio a meio cobra{" "}
            <select
              value={catalog.halfPriceRule}
              onChange={(event) =>
                void run(
                  () => updateRule.mutateAsync(event.target.value as HalfPriceRule),
                  "Regra do meio a meio salva.",
                )
              }
              className={`${inputClass} ml-1`}
              aria-label="Regra de preço do meio a meio"
            >
              <option value="MAX">pelo maior sabor</option>
              <option value="AVERAGE">pela média dos sabores</option>
            </select>
          </label>
        )}
      </div>

      {isLoading && (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
          <LoaderCircle className="size-4 animate-spin" /> Carregando cardápio do montador…
        </p>
      )}
      {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{error.message}</p>}
      {message && <p className="mt-4 text-sm font-semibold text-green-700">{message}</p>}
      {formError && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{formError}</p>}

      {catalog && (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">Tamanhos</h3>
              <ul className="mt-2 space-y-1.5">
                {catalog.sizes.map((size) => (
                  <li key={size.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span className={size.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>{size.name}</span>
                    <button type="button" className={toggleClass} onClick={() => void run(() => saveSize.mutateAsync({ id: size.id, name: size.name, active: !size.active }), "Tamanho atualizado.")}>
                      {size.active ? "Desativar" : "Ativar"}
                    </button>
                  </li>
                ))}
                {!catalog.sizes.length && <li className="text-xs text-slate-500">Nenhum tamanho ainda — cadastre P, M, G…</li>}
              </ul>
              <form onSubmit={submitSize} className="mt-2 flex gap-2">
                <input name="name" required maxLength={40} placeholder="Novo tamanho (ex.: G)" aria-label="Novo tamanho" className={`${inputClass} flex-1`} />
                <button type="submit" className={buttonClass}>Adicionar</button>
              </form>
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">Sabores (preço por tamanho)</h3>
              <ul className="mt-2 space-y-1.5">
                {catalog.flavors.map((flavor) => (
                  <li key={flavor.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className={flavor.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>{flavor.name}</span>
                      <button type="button" className={toggleClass} onClick={() => void run(() => saveFlavor.mutateAsync({ id: flavor.id, name: flavor.name, active: !flavor.active }), "Sabor atualizado.")}>
                        {flavor.active ? "Desativar" : "Ativar"}
                      </button>
                    </div>
                    <form
                      className="mt-2 flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const form = new FormData(event.currentTarget);
                        void run(
                          () => saveFlavor.mutateAsync({ id: flavor.id, name: flavor.name, prices: priceInputs(form) }),
                          "Preços do sabor salvos.",
                        );
                      }}
                    >
                      {catalog.sizes.map((size) => (
                        <label key={size.id} className="text-[11px] font-bold text-slate-600">
                          {size.name}
                          <input
                            name={`price-${size.id}`}
                            type="text" inputMode="decimal"
                            defaultValue={flavor.prices.find((price) => price.sizeId === size.id)?.price ?? ""}
                            aria-label={`Preço de ${flavor.name} no tamanho ${size.name}`}
                            className={`${inputClass} mt-1 block w-24`}
                          />
                        </label>
                      ))}
                      <button type="submit" className={buttonClass}>Salvar preços</button>
                    </form>
                  </li>
                ))}
                {!catalog.flavors.length && <li className="text-xs text-slate-500">Nenhum sabor ainda.</li>}
              </ul>
              <form onSubmit={submitFlavor} className="mt-2 flex flex-wrap items-end gap-2">
                <input name="name" required minLength={2} maxLength={80} placeholder="Novo sabor" aria-label="Novo sabor" className={`${inputClass} min-w-40 flex-1`} />
                {catalog.sizes.filter((size) => size.active).map((size) => (
                  <label key={size.id} className="text-[11px] font-bold text-slate-600">
                    {size.name}
                    <input name={`price-${size.id}`} type="text" inputMode="decimal" aria-label={`Preço no tamanho ${size.name}`} className={`${inputClass} mt-1 block w-24`} />
                  </label>
                ))}
                <button type="submit" className={buttonClass}>Adicionar sabor</button>
              </form>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">Bordas (preço por tamanho)</h3>
              <ul className="mt-2 space-y-1.5">
                {catalog.crusts.map((crust) => (
                  <li key={crust.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span className={crust.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>
                      {crust.name}{" "}
                      <span className="font-mono text-[11px] text-slate-500">
                        {crust.prices.map((price) => `${catalog.sizes.find((size) => size.id === price.sizeId)?.name ?? ""} R$ ${price.price.toFixed(2)}`).join(" · ")}
                      </span>
                    </span>
                    <button type="button" className={toggleClass} onClick={() => void run(() => saveCrust.mutateAsync({ id: crust.id, name: crust.name, active: !crust.active }), "Borda atualizada.")}>
                      {crust.active ? "Desativar" : "Ativar"}
                    </button>
                  </li>
                ))}
                {!catalog.crusts.length && <li className="text-xs text-slate-500">Nenhuma borda ainda.</li>}
              </ul>
              <form onSubmit={submitCrust} className="mt-2 flex flex-wrap items-end gap-2">
                <input name="name" required minLength={2} maxLength={80} placeholder="Nova borda" aria-label="Nova borda" className={`${inputClass} min-w-36 flex-1`} />
                {catalog.sizes.filter((size) => size.active).map((size) => (
                  <label key={size.id} className="text-[11px] font-bold text-slate-600">
                    {size.name}
                    <input name={`price-${size.id}`} type="text" inputMode="decimal" aria-label={`Preço da borda no tamanho ${size.name}`} className={`${inputClass} mt-1 block w-24`} />
                  </label>
                ))}
                <button type="submit" className={buttonClass}>Adicionar borda</button>
              </form>
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">Adicionais</h3>
              <ul className="mt-2 space-y-1.5">
                {catalog.extras.map((extra) => (
                  <li key={extra.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <span className={extra.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>
                      {extra.name} <span className="font-mono text-[11px] text-slate-500">R$ {extra.price.toFixed(2)}{extra.allowHalf ? " · pode ir numa metade" : ""}</span>
                    </span>
                    <button type="button" className={toggleClass} onClick={() => void run(() => saveExtra.mutateAsync({ id: extra.id, name: extra.name, price: extra.price, active: !extra.active }), "Adicional atualizado.")}>
                      {extra.active ? "Desativar" : "Ativar"}
                    </button>
                  </li>
                ))}
                {!catalog.extras.length && <li className="text-xs text-slate-500">Nenhum adicional ainda.</li>}
              </ul>
              <form onSubmit={submitExtra} className="mt-2 flex flex-wrap items-center gap-2">
                <input name="name" required minLength={2} maxLength={80} placeholder="Novo adicional" aria-label="Novo adicional" className={`${inputClass} min-w-36 flex-1`} />
                <input name="price" required type="text" inputMode="decimal" placeholder="Preço" aria-label="Preço do adicional" className={`${inputClass} w-24`} />
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <input name="allowHalf" type="checkbox" defaultChecked className="size-4 accent-orange-600" />
                  Pode ir numa metade
                </label>
                <button type="submit" className={buttonClass}>Adicionar</button>
              </form>
            </div>

            <div>
              <h3 className="text-xs font-black uppercase tracking-wide text-slate-700">Observações rápidas</h3>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {catalog.quickNotes.map((note) => (
                  <li key={note.id} className="flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-xs">
                    <span className={note.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>{note.label}</span>
                    <button type="button" className={toggleClass} onClick={() => void run(() => saveQuickNote.mutateAsync({ id: note.id, label: note.label, active: !note.active }), "Observação atualizada.")}>
                      {note.active ? "Desativar" : "Ativar"}
                    </button>
                  </li>
                ))}
                {!catalog.quickNotes.length && <li className="text-xs text-slate-500">Nenhuma observação ainda (ex.: Sem cebola, Bem assada).</li>}
              </ul>
              <form onSubmit={submitQuickNote} className="mt-2 flex gap-2">
                <input name="label" required minLength={2} maxLength={80} placeholder="Nova observação (ex.: Sem cebola)" aria-label="Nova observação rápida" className={`${inputClass} flex-1`} />
                <button type="submit" className={buttonClass}>Adicionar</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
