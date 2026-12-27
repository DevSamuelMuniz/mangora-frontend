"use client";

import { useFormatters } from "@/i18n/provider";

import { FormEvent, useMemo, useState } from "react";
import { useI18n, useT } from "@/i18n/provider";
import { FormatLocale } from "@/lib/format";
import { ArrowDownToLine, ArrowUpFromLine, Banknote, CheckCircle2, LoaderCircle, LockKeyhole, PlusCircle, RefreshCw, WalletCards } from "lucide-react";
import type { CashMovementType } from "@/types/cash-register";

import { useApproveDiscrepancy, useCashRegister, useCloseRegister, useOpenRegister, useRegisterMovement } from "@/features/cash-registers/hooks/useCashRegister";

const movementLabels: Record<CashMovementType, string> = { OPENING: "Abertura", SUPPLY: "Suprimento", WITHDRAWAL: "Sangria", SALE: "Venda em dinheiro", SALE_REVERSAL: "Estorno de venda" };

export default function CashRegisterPanel() {
  const { formatCurrency, formatDateTime } = useFormatters();
  const t = useT();
  const { locale } = useI18n();
  const { data, isLoading: loading, error: loadError, refetch: refresh } = useCashRegister();
  const openMutation = useOpenRegister();
  const closeMutation = useCloseRegister();
  const approveMutation = useApproveDiscrepancy();
  const movementMutation = useRegisterMovement();
  const busy = openMutation.isPending || closeMutation.isPending || movementMutation.isPending;
  const register = data?.register ?? null;
  const history = data?.history ?? [];
  const [actionError, setActionError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [action, setAction] = useState<"SUPPLY" | "WITHDRAWAL" | "CLOSE" | null>(null);
  const [approving, setApproving] = useState<{ id: string; tradeName: string; difference: number } | null>(null);
  const [resolution, setResolution] = useState("");

  async function confirmApproval() {
    if (!approving) return;
    try {
      setActionError("");
      await approveMutation.mutateAsync({ id: approving.id, resolution: resolution.trim() });
      setApproving(null);
      setResolution("");
      setFeedback(t("operations.cash.notice.differenceApproved"));
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : t("operations.cash.errors.approveFailed"));
    }
  }

  const errorMessage = actionError || (loadError instanceof Error ? loadError.message : "");

  const totals = useMemo(() => ({
    sales: register?.movements.filter((item) => item.type === "SALE").reduce((sum, item) => sum + item.amount, 0) ?? 0,
    supplies: register?.movements.filter((item) => item.type === "SUPPLY").reduce((sum, item) => sum + item.amount, 0) ?? 0,
    withdrawals: Math.abs(register?.movements.filter((item) => item.type === "WITHDRAWAL" || item.type === "SALE_REVERSAL").reduce((sum, item) => sum + item.amount, 0) ?? 0),
  }), [register]);

  async function openRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    await execute(async () => { await openMutation.mutateAsync({ openingAmount: Number(data.get("openingAmount")), notes: String(data.get("notes") ?? "") || undefined }); await refresh(); setFeedback(t("operations.cash.notice.opened")); });
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!action) return; const data = new FormData(event.currentTarget);
    await execute(async () => {
      if (action === "CLOSE") await closeMutation.mutateAsync({ actualAmount: Number(data.get("actualAmount")), notes: String(data.get("notes") ?? "") || undefined });
      else await movementMutation.mutateAsync({ type: action, amount: Number(data.get("amount")), description: String(data.get("description") ?? "") || undefined });
      await refresh(); setAction(null); setFeedback(action === "CLOSE" ? t("operations.cash.notice.closed") : t("operations.cash.notice.movementDone"));
    });
  }

  async function execute(operation: () => Promise<void>) {
    try { setActionError(""); setFeedback(""); await operation(); }
    catch (cause) { setActionError(cause instanceof Error ? cause.message : t("operations.cash.errors.closeFailed")); }
  }

  if (loading) return <div className="flex min-h-72 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-orange-600" />{t("operations.cash.loading")}</div>;

  return <section>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">Operação</p><h1 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">{t("operations.cash.title")}</h1><p className="mt-1 text-xs text-slate-500">{t("operations.cash.subtitle")}</p></div>{register && <span className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-2 text-[10px] font-bold text-green-700"><span className="size-2 rounded-full bg-green-500" />{t("operations.cash.opened")}</span>}</div>

    {errorMessage && <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{errorMessage}</div>}
    {feedback && <div role="status" className="mt-4 flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-xs font-semibold text-green-700"><CheckCircle2 className="size-4" />{feedback}</div>}

    {!register ? <div className="mt-5 grid items-start gap-4 lg:grid-cols-[1fr_0.75fr]"><form onSubmit={openRegister} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3 border-b border-slate-100 pb-4"><div className="flex size-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600"><Banknote className="size-4" /></div><div><h2 className="text-sm font-bold text-slate-950">{t("operations.cash.open")}</h2><p className="text-[10px] text-slate-400">Informe o dinheiro disponível no início do turno.</p></div></div><label htmlFor="openingAmount" className="mt-4 block text-xs font-bold text-slate-700">Saldo inicial</label><div className="relative mt-1.5"><span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">R$</span><input id="openingAmount" name="openingAmount" type="number" required min="0" step="0.01" defaultValue="0" className={`${inputClass} pl-10`} /></div><label htmlFor="openingNotes" className="mt-4 block text-xs font-bold text-slate-700">Observação (opcional)</label><textarea id="openingNotes" name="notes" rows={3} maxLength={500} className={textareaClass} /><button disabled={busy} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 text-sm font-bold text-white disabled:opacity-60">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <PlusCircle className="size-4" />}Abrir caixa</button></form><div className="rounded-2xl border border-orange-100 bg-orange-50 p-5"><LockKeyhole className="size-5 text-orange-600" /><h2 className="mt-3 text-sm font-black text-orange-950">{t("operations.cash.closed")}</h2><p className="mt-2 text-xs leading-5 text-orange-700">Vendas em dinheiro e recebimentos de pedidos exigem um caixa aberto. Pagamentos eletrônicos continuam disponíveis normalmente.</p></div></div> : <>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric locale={locale} icon={WalletCards} label={t("modules.cash.expected")} value={register.expectedAmount} tone="orange" /><Metric locale={locale} icon={Banknote} label={t("modules.cash.cashSales")} value={totals.sales} tone="green" /><Metric locale={locale} icon={ArrowDownToLine} label={t("modules.cash.supplies")} value={totals.supplies} tone="yellow" /><Metric locale={locale} icon={ArrowUpFromLine} label={t("modules.cash.withdrawals")} value={totals.withdrawals} tone="red" /></div>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setAction("SUPPLY")} className={secondaryButton}><ArrowDownToLine className="size-4" />{t("operations.cash.actions.supply")}</button><button type="button" onClick={() => setAction("WITHDRAWAL")} className={secondaryButton}><ArrowUpFromLine className="size-4" />Registrar sangria</button><button type="button" onClick={() => setAction("CLOSE")} className="flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white"><LockKeyhole className="size-4" />Fechar caixa</button></div>
      {action && <form onSubmit={submitAction} className="mt-4 rounded-2xl border border-orange-200 bg-orange-50/50 p-4"><div className="flex items-center justify-between"><div><h2 className="text-sm font-black text-slate-900">{action === "CLOSE" ? "Conferência e fechamento" : action === "SUPPLY" ? "Novo suprimento" : "Nova sangria"}</h2><p className="mt-1 text-[10px] text-slate-500">{action === "CLOSE" ? `O sistema espera ${formatCurrency(register.expectedAmount, locale)}.` : t("operations.cash.notice.movementLinked")}</p></div><button type="button" onClick={() => setAction(null)} className="text-xs font-bold text-slate-500">{t("operations.cash.cancel")}</button></div><div className="mt-3 grid gap-3 sm:grid-cols-[180px_1fr_auto]">{action === "CLOSE" ? <><input aria-label="Valor contado" name="actualAmount" type="number" min="0" step="0.01" required placeholder="Valor contado" className={inputClass} /><input aria-label="Observação do fechamento" name="notes" maxLength={500} placeholder="Observação (opcional)" className={inputClass} /></> : <><input aria-label="Valor da movimentação" name="amount" type="number" min="0.01" step="0.01" required placeholder="Valor" className={inputClass} /><input aria-label="Descrição da movimentação" name="description" required minLength={3} maxLength={180} placeholder="Descrição" className={inputClass} /></>}<button disabled={busy} className="h-11 rounded-xl bg-orange-600 px-5 text-xs font-bold text-white disabled:opacity-60">{t("operations.cash.confirm")}</button></div></form>}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-bold text-slate-950">{t("modules.cash.movements")}</h2><p className="mt-0.5 text-[10px] text-slate-400">{t("modules.cash.openedBy", { name: register.openedByName, date: formatDateTime(new Date(register.openedAt)) })}</p></div><RefreshCw className="size-4 text-slate-300" /></div><div className="divide-y divide-slate-100">{register.movements.map((movement) => <div key={movement.id} className="flex items-center gap-3 px-5 py-3"><span className={`flex size-8 items-center justify-center rounded-xl ${movement.amount >= 0 ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"}`}>{movement.amount >= 0 ? <ArrowDownToLine className="size-3.5" /> : <ArrowUpFromLine className="size-3.5" />}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{movement.description}</p><p className="mt-0.5 text-[9px] text-slate-400">{movementLabels[movement.type]} · {movement.createdByName} · {formatDateTime(new Date(movement.createdAt))}</p></div><strong className={`text-xs ${movement.amount >= 0 ? "text-green-600" : "text-red-600"}`}>{movement.amount >= 0 ? "+ " : "- "}{formatCurrency(Math.abs(movement.amount), locale)}</strong></div>)}</div></div>
    </>}

    <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="text-sm font-bold text-slate-950">Histórico de caixas</h2><p className="mt-0.5 text-[10px] text-slate-400">Últimas aberturas e conferências da empresa.</p></div><div className="overflow-x-auto"><table className="mangora-card-table w-full min-w-[680px] text-left"><thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400"><tr><th className="px-5 py-3">Abertura</th><th className="px-4 py-3">Operador</th><th className="px-4 py-3">{t("operations.cash.expected")}</th><th className="px-4 py-3">{t("operations.cash.counted")}</th><th className="px-5 py-3">{t("operations.cash.difference")}</th></tr></thead><tbody className="divide-y divide-slate-100">{history.filter((item) => item.status === "CLOSED").map((item) => <tr key={item.id}><td className="px-5 py-3 text-xs text-slate-600">{formatDateTime(new Date(item.openedAt))}</td><td className="px-4 py-3 text-xs font-bold text-slate-700">{item.openedByName}</td><td className="px-4 py-3 text-xs">{formatCurrency(item.expectedAmount ?? 0, locale)}</td><td className="px-4 py-3 text-xs">{formatCurrency(item.actualAmount ?? 0, locale)}</td><td className="px-5 py-3"><p className={`text-xs font-black ${(item.difference ?? 0) === 0 ? "text-green-600" : "text-red-600"}`}>{formatCurrency(item.difference ?? 0, locale)}</p>{(item.difference ?? 0) !== 0 && !item.discrepancyApprovedAt && <button type="button" onClick={() => { setApproving({ id: item.id, tradeName: item.openedByName, difference: item.difference ?? 0 }); setResolution(""); }} className="mt-1 rounded-lg border border-amber-200 px-2 py-1 text-[9px] font-bold text-amber-700 hover:bg-amber-50">{t("operations.cash.approveDifference")}</button>}{item.discrepancyApprovedAt && <p className="mt-1 text-[9px] font-semibold text-green-700">Aprovada por {item.discrepancyApprovedByName}</p>}</td></tr>)}{!history.some((item) => item.status === "CLOSED") && <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-400">Nenhum caixa fechado ainda.</td></tr>}</tbody></table></div></div>
      {approving && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"><div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"><div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><CheckCircle2 className="size-4" /></div><h2 className="mt-4 text-base font-black text-slate-950">{t("operations.cash.approveDifference")}</h2><p className="mt-2 text-xs leading-5 text-slate-500">O fechamento de <strong className="text-slate-700">{approving.tradeName}</strong> teve diferença de <strong className={approving.difference < 0 ? "text-red-600" : "text-green-600"}>{formatCurrency(approving.difference, locale)}</strong>. Explique o motivo para ficar registrado no histórico.</p><textarea value={resolution} onChange={(event) => setResolution(event.target.value)} maxLength={500} rows={3} placeholder="Ex.: troco preparado com antecedência..." className="mt-4 w-full resize-none rounded-xl border border-slate-200 p-3 text-xs outline-none focus:border-orange-300 focus:ring-4 focus:ring-orange-100" /><div className="mt-5 flex justify-end gap-2"><button type="button" disabled={approveMutation.isPending} onClick={() => setApproving(null)} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">{t("operations.cash.cancel")}</button><button type="button" disabled={approveMutation.isPending || resolution.trim().length < 3} onClick={() => void confirmApproval()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber-500 px-4 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50">{approveMutation.isPending && <LoaderCircle className="size-3.5 animate-spin" />}Aprovar</button></div></div></div>}
  </section>;
}

function Metric({ icon: Icon, label, value, tone, locale }: { icon: typeof Banknote; label: string; value: number; locale: FormatLocale; tone: "orange" | "green" | "yellow" | "red" }) {
  const { formatCurrency } = useFormatters(); const colors = { orange: "bg-orange-50 text-orange-600", green: "bg-green-50 text-green-600", yellow: "bg-yellow-50 text-yellow-600", red: "bg-red-50 text-red-600" }; return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className={`flex size-9 items-center justify-center rounded-xl ${colors[tone]}`}><Icon className="size-4" /></div><p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-xl font-black text-slate-950">{formatCurrency(value, locale)}</p></div>; }
const inputClass = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-950 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const textareaClass = "mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100";
const secondaryButton = "flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 hover:border-orange-200 hover:text-orange-700";
