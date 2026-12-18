"use client";

import { FormEvent, useState } from "react";
import { LoaderCircle, Plus, Sparkles } from "lucide-react";

import { useFormatters } from "@/i18n/provider";
import {
  useApplyBuilderTemplate,
  useItemBuilderCatalog,
  useSaveBuilderGroup,
  useSaveBuilderOption,
  useSaveBuilderQuickNote,
} from "@/features/item-builder/hooks/useItemBuilder";
import { BUILDER_KIND_META } from "@/lib/item-builder";
import { parseCurrency } from "@/lib/format";
import type { OptionBuilderKind } from "@/types/item-builder";

/**
 * Configuração de um tipo de montador por opções (hambúrguer, sushi,
 * almoço, genérico): grupos com regra de escolha, opções com acréscimo
 * de preço e observações rápidas. Modelo pronto é ponto de partida
 * editável — aplicar de novo não duplica nem sobrescreve preço ajustado.
 */
export default function OptionBuilderSettings({ kind }: { kind: OptionBuilderKind }) {
  const { formatCurrency } = useFormatters();
  const { data, isLoading, error } = useItemBuilderCatalog(true, true);
  const applyTemplate = useApplyBuilderTemplate();
  const saveGroup = useSaveBuilderGroup();
  const saveOption = useSaveBuilderOption();
  const saveQuickNote = useSaveBuilderQuickNote();
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const meta = BUILDER_KIND_META[kind];
  const catalog = data?.kinds[kind];
  const busy =
    applyTemplate.isPending || saveGroup.isPending || saveOption.isPending || saveQuickNote.isPending;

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

  function submitGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const selectionType = String(form.get("selectionType")) === "SINGLE" ? "SINGLE" : "MULTI";
    const required = form.get("required") === "on";
    const maxSelect = selectionType === "SINGLE" ? 1 : Math.max(1, Number(form.get("maxSelect")) || 8);
    if (name.length < 2) return;
    void run(
      () =>
        saveGroup.mutateAsync({
          kind,
          name,
          selectionType,
          minSelect: required ? 1 : 0,
          maxSelect,
          sortOrder: catalog?.groups.length ?? 0,
        }),
      "Grupo salvo. Agora adicione as opções dele.",
    );
    event.currentTarget.reset();
  }

  function submitOption(groupId: string, sortOrder: number) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const name = String(form.get("name") ?? "").trim();
      const price = parseCurrency(String(form.get("price") ?? "0"));
      if (!name || !Number.isFinite(price) || price < 0) return;
      void run(
        () => saveOption.mutateAsync({ groupId, name, price, sortOrder }),
        "Opção salva.",
      );
      event.currentTarget.reset();
    };
  }

  function submitQuickNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const label = String(form.get("label") ?? "").trim();
    if (label.length < 2) return;
    void run(
      () =>
        saveQuickNote.mutateAsync({ kind, label, sortOrder: catalog?.quickNotes.length ?? 0 }),
      "Observação salva.",
    );
    event.currentTarget.reset();
  }

  const inputClass =
    "h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
  const buttonClass =
    "inline-flex h-10 items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 text-xs font-bold text-white transition hover:bg-orange-500 disabled:opacity-50";
  const toggleClass = "text-[11px] font-bold text-orange-600 hover:underline";

  if (isLoading) {
    return (
      <p className="flex items-center gap-2 p-5 text-sm text-slate-500">
        <LoaderCircle className="size-4 animate-spin" /> Carregando montador de {meta.label}…
      </p>
    );
  }
  if (error) {
    return <p role="alert" className="p-5 text-sm font-semibold text-red-700">{error.message}</p>;
  }
  if (!catalog) return null;

  const empty = catalog.groups.length === 0;

  return (
    <div className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h3 className="text-sm font-black text-slate-950">Montador de {meta.label.toLocaleLowerCase("pt-BR")}</h3>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            {meta.hint} O preço final é o preço base do produto mais os acréscimos das
            opções escolhidas no PDV. {meta.example}.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(
              () => applyTemplate.mutateAsync(kind),
              empty
                ? "Modelo pronto aplicado. Ajuste nomes e preços do seu jeito."
                : "Modelo conferido: o que já existia foi mantido, sem duplicar.",
            )
          }
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3.5 text-xs font-bold text-orange-700 transition hover:bg-orange-100 disabled:opacity-50"
        >
          <Sparkles className="size-4" />
          {empty ? "Aplicar modelo pronto" : "Completar com o modelo"}
        </button>
      </div>

      {message && <p className="mt-3 rounded-xl bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">{message}</p>}
      {formError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{formError}</p>}

      {empty ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
          <p className="text-sm font-bold text-slate-800">Nenhum grupo ainda neste montador</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
            Aplique o modelo pronto para começar em segundos ou crie o primeiro grupo
            abaixo (ex.: {kind === "BURGER" ? "Pão" : kind === "SUSHI" ? "Formato" : kind === "LUNCH" ? "Proteína" : "Complementos"}).
            Depois marque um produto como “{meta.label}” no cadastro dele.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {catalog.groups.map((group) => (
            <article key={group.id} className={`rounded-2xl border p-3.5 ${group.active ? "border-slate-200 bg-slate-50/70" : "border-slate-200 bg-white opacity-70"}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-black text-slate-950">{group.name}</h4>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                    {group.selectionType === "SINGLE"
                      ? "Escolha única"
                      : `Múltipla escolha · até ${group.maxSelect}`}
                    {group.minSelect > 0 ? " · obrigatório" : " · opcional"}
                  </p>
                </div>
                <button
                  type="button"
                  className={toggleClass}
                  onClick={() =>
                    void run(
                      () =>
                        saveGroup.mutateAsync({
                          id: group.id, kind, name: group.name,
                          selectionType: group.selectionType,
                          minSelect: group.minSelect, maxSelect: group.maxSelect,
                          active: !group.active,
                        }),
                      "Grupo atualizado.",
                    )
                  }
                >
                  {group.active ? "Desativar grupo" : "Ativar grupo"}
                </button>
              </div>

              <ul className="mt-3 flex flex-wrap gap-1.5">
                {group.options.map((option) => (
                  <li
                    key={option.id}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${option.active ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50"}`}
                  >
                    <span className={option.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>
                      {option.name}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-orange-600">
                      {option.price > 0 ? `+${formatCurrency(option.price)}` : "incluso"}
                    </span>
                    <button
                      type="button"
                      className={toggleClass}
                      aria-label={`${option.active ? "Desativar" : "Ativar"} ${option.name}`}
                      onClick={() =>
                        void run(
                          () => saveOption.mutateAsync({ id: option.id, active: !option.active }),
                          "Opção atualizada.",
                        )
                      }
                    >
                      {option.active ? "desativar" : "ativar"}
                    </button>
                  </li>
                ))}
                {!group.options.length && (
                  <li className="text-xs text-slate-500">Sem opções — adicione a primeira abaixo.</li>
                )}
              </ul>

              <form onSubmit={submitOption(group.id, group.options.length)} className="mt-3 flex flex-wrap gap-2">
                <input name="name" required maxLength={80} placeholder="Nova opção" aria-label={`Nova opção em ${group.name}`} className={`${inputClass} min-w-36 flex-1`} />
                <input name="price" type="text" inputMode="decimal" placeholder="Acréscimo R$" aria-label="Acréscimo de preço" className={`${inputClass} w-28`} />
                <button type="submit" disabled={busy} className={buttonClass}>
                  <Plus className="size-3.5" /> Opção
                </button>
              </form>
            </article>
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <form onSubmit={submitGroup} className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <h4 className="text-xs font-black uppercase tracking-wide text-slate-700">Novo grupo de opções</h4>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input name="name" required minLength={2} maxLength={80} placeholder="Nome do grupo (ex.: Molhos)" aria-label="Nome do grupo" className={`${inputClass} min-w-40 flex-1`} />
            <select name="selectionType" aria-label="Tipo de escolha" className={inputClass} defaultValue="MULTI">
              <option value="SINGLE">Escolha única</option>
              <option value="MULTI">Múltipla escolha</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              até
              <input name="maxSelect" type="number" min={1} max={20} defaultValue={8} aria-label="Máximo de escolhas" className={`${inputClass} w-16`} />
            </label>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <input name="required" type="checkbox" className="size-4 accent-orange-600" />
              Obrigatório
            </label>
            <button type="submit" disabled={busy} className={buttonClass}>
              <Plus className="size-3.5" /> Grupo
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <h4 className="text-xs font-black uppercase tracking-wide text-slate-700">Observações rápidas</h4>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {catalog.quickNotes.map((note) => (
              <li key={note.id} className="flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-xs">
                <span className={note.active ? "font-bold text-slate-900" : "text-slate-400 line-through"}>{note.label}</span>
                <button
                  type="button"
                  className={toggleClass}
                  onClick={() =>
                    void run(
                      () => saveQuickNote.mutateAsync({ id: note.id, kind, label: note.label, active: !note.active }),
                      "Observação atualizada.",
                    )
                  }
                >
                  {note.active ? "desativar" : "ativar"}
                </button>
              </li>
            ))}
            {!catalog.quickNotes.length && <li className="text-xs text-slate-500">Nenhuma ainda.</li>}
          </ul>
          <form onSubmit={submitQuickNote} className="mt-2.5 flex gap-2">
            <input name="label" required minLength={2} maxLength={80} placeholder="Nova observação (ex.: Sem cebola)" aria-label="Nova observação rápida" className={`${inputClass} flex-1`} />
            <button type="submit" disabled={busy} className={buttonClass}>Adicionar</button>
          </form>
        </div>
      </div>
    </div>
  );
}
