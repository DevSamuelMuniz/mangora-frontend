"use client";

import { useFormatters } from "@/i18n/provider";

import { Banknote, ChevronDown, CreditCard, LoaderCircle, Plus, QrCode, Trash2, WalletCards } from "lucide-react";
import { useEffect, useState } from "react";

import { formatDocument, parseCurrency } from "@/lib/format";
import { paymentMethodLabels, type PaymentMethod } from "@/types/sale";

/** Formas do dia a dia em botões grandes; o resto fica atrás de "Outros". */
const PRIMARY_METHODS: { method: PaymentMethod; label: string; icon: typeof QrCode }[] = [
    { method: "PIX", label: "Pix", icon: QrCode },
    { method: "CASH", label: "Dinheiro", icon: Banknote },
    { method: "CREDIT_CARD", label: "Crédito", icon: CreditCard },
    { method: "DEBIT_CARD", label: "Débito", icon: WalletCards },
];
const OTHER_METHODS: PaymentMethod[] = ["BOLETO", "CHECK", "STORE_CREDIT"];
const DEFERRED: PaymentMethod[] = ["CHECK", "STORE_CREDIT"];
const QUICK_AMOUNTS = [1, 5, 10, 20, 50, 100];

export type PaymentPart = { method: PaymentMethod; amount: string };

type PaymentStepProps = {
    parts: PaymentPart[];
    onPartsChange: (parts: PaymentPart[] | ((prev: PaymentPart[]) => PaymentPart[])) => void;
    dueDate: string;
    onDueDate: (date: string) => void;
    customerDocument: string;
    onCustomerDocument: (value: string) => void;
    total: number;
    onPay: () => void;
    paying: boolean;
    receivedAmount: string;
    onReceivedAmount: (value: string) => void;
};

/**
 * Pagamento em uma confirmação só: escolher a forma nos botões grandes e
 * confirmar. O resumo editável fica ao lado, na mesma tela.
 */
export default function PaymentStep({
    parts,
    onPartsChange,
    dueDate,
    onDueDate,
    customerDocument,
    onCustomerDocument,
    total,
    onPay,
    paying,
    receivedAmount,
    onReceivedAmount,
}: PaymentStepProps) {
    const { formatCurrency } = useFormatters();
    const isSingle = parts.length === 1;
    const [othersOpen, setOthersOpen] = useState(() => parts.some((part) => OTHER_METHODS.includes(part.method)));
    const deferred = parts.some((part) => DEFERRED.includes(part.method));
    const isCash = parts.some((part) => part.method === "CASH");
    const partAmount = (part: PaymentPart) => (isSingle ? total : parseCurrency(part.amount));
    const cashPartAmount = parts
        .filter((part) => part.method === "CASH")
        .reduce((sum, part) => sum + partAmount(part), 0);
    const receivedValue = parseCurrency(receivedAmount);
    const change = receivedValue - cashPartAmount;
    const insufficient = isCash && receivedAmount !== "" && receivedValue < cashPartAmount;
    const parsedParts = parts.map((part) => ({ method: part.method, amount: parseCurrency(part.amount) }));
    const splitValid =
        isSingle || (parsedParts.every((part) => part.amount > 0) && Math.abs(parsedParts.reduce((sum, part) => sum + part.amount, 0) - total) < 0.01);
    const payDisabled = !splitValid || insufficient || paying;

    function updateAmount(index: number, value: string) {
        onPartsChange((prev) => {
            const next = prev.map((part, i) => (i === index ? { ...part, amount: value } : part));
            if (next.length === 2) {
                const other = 1 - index;
                next[other] = { ...next[other], amount: Math.max(0, total - parseCurrency(value)).toFixed(2).replace(".", ",") };
            }
            return next;
        });
    }

    function updateMethod(index: number, method: PaymentMethod) {
        onPartsChange((prev) => prev.map((part, i) => (i === index ? { ...part, method } : part)));
    }

    function addSecondMethod() {
        onPartsChange((prev) => {
            const half = Math.round((total / 2) * 100) / 100;
            return [
                { ...prev[0], amount: half.toFixed(2).replace(".", ",") },
                { method: "PIX", amount: (Math.round((total - half) * 100) / 100).toFixed(2).replace(".", ",") },
            ];
        });
    }

    function removeSecondMethod() {
        onPartsChange((prev) => [{ method: prev[0].method, amount: "" }]);
    }

    function addQuick(delta: number) {
        onReceivedAmount((receivedValue + delta).toFixed(2).replace(".", ","));
    }

    // Teclas 1–4 escolhem Pix/Dinheiro/Crédito/Débito (sem roubar digitação).
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const target = event.target;
            if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
            const index = ["1", "2", "3", "4"].indexOf(event.key);
            if (index >= 0 && parts.length === 1) updateMethod(0, PRIMARY_METHODS[index].method);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    });

    const methodButtons = (part: PaymentPart, index: number) => (
        <div>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Forma de pagamento ${index + 1}`}>
                {PRIMARY_METHODS.map(({ method, label, icon: Icon }, methodIndex) => {
                    const selected = part.method === method;
                    return (
                        <button
                            key={method}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => updateMethod(index, method)}
                            className={`flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 font-[family-name:var(--font-bricolage)] text-base font-black transition ${
                                selected
                                    ? "border-orange bg-orange text-white shadow-lg shadow-orange-950/40"
                                    : "border-pdv-line bg-pdv-field text-pdv-fg hover:border-pdv-gold/60"
                            }`}
                        >
                            <Icon className="size-5" />
                            {label}
                            {isSingle && <span className={`font-mono text-[9px] font-bold ${selected ? "text-white/70" : "text-pdv-fg/40"}`}>tecla {methodIndex + 1}</span>}
                        </button>
                    );
                })}
            </div>

            <button
                type="button"
                onClick={() => setOthersOpen((open) => !open)}
                aria-expanded={othersOpen}
                className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-pdv-line text-xs font-bold text-pdv-fg/70 transition hover:border-pdv-gold hover:text-pdv-gold"
            >
                Outros (boleto, cheque, fiado)
                <ChevronDown className={`size-3.5 transition-transform ${othersOpen ? "rotate-180" : ""}`} />
            </button>
            {othersOpen && (
                <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Outras formas de pagamento">
                    {OTHER_METHODS.map((method) => {
                        const selected = part.method === method;
                        return (
                            <button
                                key={method}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => updateMethod(index, method)}
                                className={`flex h-12 items-center justify-center rounded-xl border-2 text-sm font-black transition ${
                                    selected ? "border-orange bg-orange text-white" : "border-pdv-line bg-pdv-field text-pdv-fg hover:border-pdv-gold/60"
                                }`}
                            >
                                {paymentMethodLabels[method]}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );

    return (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 rounded-2xl border-2 border-pdv-line bg-pdv-panel p-6">
            <div className="flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-bricolage)] text-xl font-black text-pdv-fg">Pagamento</h2>
                <p className="font-[family-name:var(--font-bricolage)] text-3xl font-black leading-none text-pdv-gold">{formatCurrency(total)}</p>
            </div>

            {parts.map((part, index) => (
                <div key={index}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/70">
                            {parts.length === 1 ? "Forma de pagamento" : index === 0 ? "1ª forma" : "2ª forma"}
                        </span>
                        {index === 1 && (
                            <button type="button" onClick={removeSecondMethod} aria-label="Remover 2ª forma" className="flex size-7 items-center justify-center rounded-md text-pdv-fg/50 transition hover:bg-red-500/10 hover:text-red-400">
                                <Trash2 className="size-4" />
                            </button>
                        )}
                    </div>
                    {methodButtons(part, index)}
                    {!isSingle && (
                        <input
                            type="text"
                            inputMode="decimal"
                            value={part.amount}
                            onChange={(event) => updateAmount(index, event.target.value.replace(/[^\d,.]/g, "").slice(0, 10))}
                            onFocus={(event) => event.target.select()}
                            aria-label={`Valor do ${index + 1}º pagamento`}
                            className="mt-2 h-12 w-full rounded-xl border border-pdv-line bg-pdv-input px-3 text-right font-mono text-base font-bold text-pdv-input-fg outline-none focus:border-pdv-gold"
                        />
                    )}
                </div>
            ))}

            {isSingle ? (
                <button type="button" onClick={addSecondMethod} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-pdv-line text-xs font-bold text-pdv-fg/80 transition hover:border-pdv-gold hover:text-pdv-gold">
                    <Plus className="size-3.5" /> Dividir em 2 formas de pagamento
                </button>
            ) : (
                <button type="button" onClick={addSecondMethod} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-pdv-line font-mono text-[10px] font-bold text-pdv-fg/60 transition hover:border-pdv-gold hover:text-pdv-gold">
                    Dividir igualmente (50/50)
                </button>
            )}
            {!splitValid && (
                <p className="text-center font-mono text-[10px] text-red-400">Os valores dos pagamentos não somam o total ({formatCurrency(total)}).</p>
            )}

            {deferred && (
                <label className="block">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/70">Vencimento (cheque / fiado)</span>
                    <input type="date" value={dueDate} onChange={(event) => onDueDate(event.target.value)} className="mt-1.5 h-12 w-full rounded-xl border border-pdv-line bg-pdv-input px-3 text-sm font-semibold text-pdv-input-fg outline-none focus:border-pdv-gold" />
                </label>
            )}

            {isCash && (
                <div className="rounded-xl border border-pdv-line bg-pdv-field p-3">
                    <div className="flex items-center justify-between">
                        <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/70">
                            <Banknote className="size-3.5 text-pdv-gold" /> Valor recebido
                        </p>
                        <p className="font-mono text-[10px] text-pdv-fg/60">Em dinheiro: <strong className="text-pdv-fg">{formatCurrency(cashPartAmount)}</strong></p>
                    </div>
                    <input
                        type="text"
                        inputMode="decimal"
                        value={receivedAmount}
                        onChange={(event) => onReceivedAmount(event.target.value.replace(/[^\d,.]/g, "").slice(0, 10))}
                        onFocus={(event) => event.target.select()}
                        placeholder="0,00"
                        aria-label="Valor recebido em dinheiro"
                        className={`mt-2 h-14 w-full rounded-xl border bg-pdv-input px-3 text-right font-mono text-2xl font-black tracking-wide outline-none placeholder:text-pdv-input-fg/30 ${insufficient ? "border-red-400/60 text-red-400" : "border-pdv-line text-pdv-input-fg focus:border-pdv-gold"}`}
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => onReceivedAmount(cashPartAmount.toFixed(2).replace(".", ","))} className="rounded-lg border border-pdv-line bg-pdv-panel px-2.5 py-1.5 font-mono text-[11px] font-bold text-pdv-fg transition hover:border-pdv-gold">
                            Exato
                        </button>
                        {QUICK_AMOUNTS.map((amount) => (
                            <button key={amount} type="button" onClick={() => addQuick(amount)} className="rounded-lg border border-pdv-line bg-pdv-panel px-2.5 py-1.5 font-mono text-[11px] font-bold text-pdv-fg transition hover:border-pdv-gold">
                                +R${amount}
                            </button>
                        ))}
                    </div>
                    <div className={`mt-3 flex items-center justify-between rounded-lg px-3 py-2 ${change >= 0 ? "bg-pdv-ok/10" : "bg-red-500/10"}`}>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/70">Troco</span>
                        <strong className={`font-[family-name:var(--font-bricolage)] text-2xl font-black leading-none ${change >= 0 ? "text-pdv-ok" : "text-red-400"}`}>
                            {receivedAmount ? formatCurrency(Math.max(0, change)) : "—"}
                        </strong>
                    </div>
                    {insufficient && <p className="mt-1.5 text-center font-mono text-[10px] text-red-400">Dinheiro recebido menor que a parte em dinheiro — falta {formatCurrency(-change)}.</p>}
                </div>
            )}

            <label className="block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/70">CPF / CNPJ na nota (opcional)</span>
                <input
                    type="text"
                    inputMode="numeric"
                    value={customerDocument}
                    onChange={(event) => onCustomerDocument(event.target.value.replace(/\D/g, "").slice(0, 14))}
                    placeholder="Opcional"
                    className="mt-2 h-12 w-full rounded-xl border border-pdv-line bg-pdv-input px-3 font-mono text-base font-bold tracking-widest text-pdv-input-fg outline-none placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-pdv-input-fg/40 focus:border-pdv-gold"
                />
                {customerDocument && <p className="mt-1 font-mono text-[10px] text-pdv-fg/50">CPF: {formatDocument(customerDocument, "INDIVIDUAL")}</p>}
            </label>

            <button
                type="button"
                onClick={onPay}
                disabled={payDisabled}
                className="mt-1 flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-orange font-[family-name:var(--font-bricolage)] text-lg font-black text-white shadow-lg shadow-orange-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
                {paying ? <><LoaderCircle className="size-5 animate-spin" />Finalizando venda...</> : <>Confirmar pagamento — {formatCurrency(total)}</>}
            </button>
            <p className="text-center font-mono text-[10px] text-pdv-fg/40">Uma confirmação só: conferiu o resumo ao lado, confirmou, acabou. F4 também confirma.</p>
        </div>
    );
}
