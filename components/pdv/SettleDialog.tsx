"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
    Banknote,
    CheckCircle2,
    ChevronDown,
    CreditCard,
    LoaderCircle,
    QrCode,
    ReceiptText,
    RotateCcw,
    WalletCards,
    X,
} from "lucide-react";

import { useFormatters, useT } from "@/i18n/provider";
import { parseCurrency } from "@/lib/format";
import { IdempotencyAttempt, roundMoney, settlementMath } from "@/lib/pdv-open-accounts";
import { itemCompositionLines } from "@/lib/item-builder";
import type { PaymentMethod } from "@/types/sale";
import type { PosCharge, PosSettlement } from "@/types/pos-settlement";
import { useToast } from "@/components/ui/toast";
import {
    useCancelPosCharge,
    usePayPosCharge,
    usePosChargeDetail,
    useReversePosSettlement,
} from "@/features/pos-settlements/hooks/usePosSettlements";
import { chargeElapsedLabel, chargeSubtitle, chargeTitle } from "./charge-labels";

/**
 * Fechamento rápido de mesa/comanda/venda pendente, num clique da
 * coluna de abertas: baixa total ou parcial, forma, valor entregue,
 * troco/faltou, gorjeta, desconto, observação/reclamação, cancelar com
 * motivo (gestor) e estorno com rastro visível (gestor).
 *
 * Verdade da API: tudo vai pelo contrato real /pos-settlements, com
 * chave de idempotência por tentativa. Erro do servidor (400/403/404/
 * 409, em pt-BR) aparece na tela como veio — nada finge sucesso.
 * Cheque/fiado não baixam conta (o servidor rejeita), então nem são
 * oferecidos aqui.
 */

const METHODS: { method: PaymentMethod; icon: typeof QrCode }[] = [
    { method: "PIX", icon: QrCode },
    { method: "CASH", icon: Banknote },
    { method: "CREDIT_CARD", icon: CreditCard },
    { method: "DEBIT_CARD", icon: WalletCards },
    { method: "BOLETO", icon: ReceiptText },
];

const moneyInput = (value: number) => value.toFixed(2).replace(".", ",");

type DoneState = {
    text: string;
    /** Baixa que pode ser estornada daqui (gestor). */
    settlementId: string | null;
    /** Correção disponível: conta reaberta + baixa original estornada. */
    correction: { charge: PosCharge; correctsSettlementId: string } | null;
};

export default function SettleDialog({
    charge: summary,
    canManage,
    maximumDiscountPercent,
    correctsSettlementId,
    onLaunchCorrection,
    onClose,
}: {
    charge: PosCharge;
    /** Dono/admin/gerente: cancelar, estornar e aceitar faltou. */
    canManage: boolean;
    maximumDiscountPercent: number | null;
    correctsSettlementId: string | null;
    onLaunchCorrection: (charge: PosCharge, correctsSettlementId: string) => void;
    onClose: () => void;
}) {
    const { formatCurrency, formatDateTime } = useFormatters();
    const t = useT();
    const toast = useToast();
    const detail = usePosChargeDetail(summary.chargeType, summary.targetId);
    const payCharge = usePayPosCharge();
    const reverseSettlement = useReversePosSettlement();
    const cancelCharge = useCancelPosCharge();

    const charge = detail.data ?? summary;
    const title = chargeTitle(charge, t);

    const [method, setMethod] = useState<PaymentMethod>("PIX");
    const [appliedInput, setAppliedInput] = useState("");
    const [receivedInput, setReceivedInput] = useState("");
    const [discountInput, setDiscountInput] = useState("");
    const [tipInput, setTipInput] = useState("");
    const [acceptShortage, setAcceptShortage] = useState(false);
    const [note, setNote] = useState("");
    const [complaint, setComplaint] = useState("");
    const [cancelOpen, setCancelOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState("");
    const [reversingId, setReversingId] = useState<string | null>(null);
    const [reverseReason, setReverseReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState<DoneState | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Chave por tentativa: retry do mesmo payload reusa, mudou o valor
    // ou a forma, nasce chave nova (ver IdempotencyAttempt).
    const payAttempt = useRef(new IdempotencyAttempt());
    const reverseAttempt = useRef(new IdempotencyAttempt());
    const cancelAttempt = useRef(new IdempotencyAttempt());

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !busy) onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [busy, onClose]);

    const discount = parseCurrency(discountInput);
    const tip = parseCurrency(tipInput);
    const math = useMemo(
        () =>
            settlementMath({
                remainingAmount: charge.remainingAmount,
                discount,
                tip,
                received: receivedInput ? parseCurrency(receivedInput) : null,
                applied: appliedInput ? parseCurrency(appliedInput) : null,
            }),
        [charge.remainingAmount, discount, tip, receivedInput, appliedInput],
    );
    const readOnly =
        charge.paymentStatus === "PAID" || charge.paymentStatus === "CANCELLED" || done !== null;
    const discountCap =
        maximumDiscountPercent === null ? null : (charge.total * maximumDiscountPercent) / 100;
    const discountAboveCap =
        discountCap !== null && charge.discountAmount + discount > discountCap + 0.005;
    const shortageBlocked = math.shortage > 0 && !acceptShortage;
    const submitDisabled =
        busy || math.empty || math.discountTooBig || math.appliedTooBig || shortageBlocked;

    const settlements = useMemo(
        () =>
            [...(detail.data?.settlements ?? [])].sort((a, b) =>
                b.createdAt.localeCompare(a.createdAt),
            ),
        [detail.data],
    );
    const reversedIds = useMemo(
        () =>
            new Set(
                settlements
                    .filter((entry) => entry.kind === "REVERSAL" && entry.reversalOfId)
                    .map((entry) => entry.reversalOfId as string),
            ),
        [settlements],
    );

    function fail(cause: unknown) {
        const message =
            cause instanceof Error ? cause.message : t("pdv.openAccounts.loadError");
        setError(message);
        toast.error(message);
    }

    async function settle() {
        setBusy(true);
        setError(null);
        const body = {
            paymentMethod: method,
            receivedAmount: roundMoney(math.received),
            ...(appliedInput ? { appliedAmount: roundMoney(math.applied) } : {}),
            ...(discount > 0 ? { discountAmount: roundMoney(discount) } : {}),
            ...(tip > 0 ? { tipAmount: roundMoney(tip) } : {}),
            ...(math.shortage > 0 && acceptShortage ? { acceptShortage: true } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(complaint.trim() ? { complaint: complaint.trim() } : {}),
            ...(correctsSettlementId ? { correctsSettlementId } : {}),
        };
        const fingerprint = JSON.stringify({
            chargeType: charge.chargeType,
            targetId: charge.targetId,
            ...body,
        });
        try {
            const result = await payCharge.mutateAsync({
                chargeType: charge.chargeType,
                targetId: charge.targetId,
                idempotencyKey: payAttempt.current.keyFor(fingerprint),
                ...body,
            });
            payAttempt.current.clear();
            const methodLabel = t(`pdv.openAccounts.settle.methods.${method}`);
            const text =
                result.settlement.remainingAfter > 0
                    ? t("pdv.openAccounts.settle.donePartial", {
                          amount: formatCurrency(result.settlement.keptAmount),
                          method: methodLabel,
                          remaining: formatCurrency(result.settlement.remainingAfter),
                      })
                    : t("pdv.openAccounts.settle.donePaid", {
                          title,
                          amount: formatCurrency(result.settlement.keptAmount),
                          method: methodLabel,
                      });
            setDone({ text, settlementId: result.settlement.id, correction: null });
            toast.success(text);
        } catch (cause) {
            fail(cause);
        } finally {
            setBusy(false);
        }
    }

    async function cancelAccount() {
        const reason = cancelReason.trim();
        if (reason.length < 3) return setError(t("pdv.openAccounts.settle.invalidReason"));
        setBusy(true);
        setError(null);
        const fingerprint = JSON.stringify({
            chargeType: charge.chargeType,
            targetId: charge.targetId,
            reason,
        });
        try {
            const result = await cancelCharge.mutateAsync({
                chargeType: charge.chargeType,
                targetId: charge.targetId,
                idempotencyKey: cancelAttempt.current.keyFor(fingerprint),
                reason,
            });
            cancelAttempt.current.clear();
            const text = result.alreadyCancelled
                ? t("pdv.openAccounts.settle.doneAlreadyCancelled", { title })
                : t("pdv.openAccounts.settle.doneCancelled", { title });
            setDone({ text, settlementId: null, correction: null });
            toast.success(text);
        } catch (cause) {
            fail(cause);
        } finally {
            setBusy(false);
        }
    }

    async function reverse(settlementId: string, reason: string) {
        if (reason.trim().length < 3)
            return setError(t("pdv.openAccounts.settle.invalidReason"));
        setBusy(true);
        setError(null);
        const fingerprint = JSON.stringify({ settlementId, reason: reason.trim() });
        try {
            const result = await reverseSettlement.mutateAsync({
                settlementId,
                idempotencyKey: reverseAttempt.current.keyFor(fingerprint),
                reason: reason.trim(),
            });
            reverseAttempt.current.clear();
            const reopened = result.reopenedCharges[0] ?? null;
            const text = t("pdv.openAccounts.settle.doneReversed");
            setDone({
                text,
                settlementId: null,
                correction: reopened
                    ? { charge: reopened, correctsSettlementId: settlementId }
                    : null,
            });
            setReversingId(null);
            setReverseReason("");
            toast.success(text);
        } catch (cause) {
            fail(cause);
        } finally {
            setBusy(false);
        }
    }

    const inputClass =
        "h-11 w-full rounded-xl border border-pdv-line bg-pdv-input px-3 text-right font-mono text-base font-bold text-pdv-input-fg outline-none focus:border-pdv-gold";
    const labelClass =
        "font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/60";
    const moneyField = (
        label: string,
        value: string,
        onChange: (value: string) => void,
        placeholder: string,
    ) => (
        <label className="block">
            <span className={labelClass}>{label}</span>
            <input
                type="text"
                inputMode="decimal"
                value={value}
                placeholder={placeholder}
                onChange={(event) =>
                    onChange(event.target.value.replace(/[^\d,.]/g, "").slice(0, 12))
                }
                onFocus={(event) => event.target.select()}
                aria-label={label}
                className={`${inputClass} mt-1`}
            />
        </label>
    );

    const historyEntry = (entry: PosSettlement) => {
        const isReversal = entry.kind === "REVERSAL";
        const wasReversed = reversedIds.has(entry.id);
        return (
            <li key={entry.id} className="rounded-xl bg-pdv-line/50 px-3 py-2">
                <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-xs font-semibold leading-5 text-pdv-fg/80">
                        <span className="font-mono text-[10px] text-pdv-fg/40">
                            {formatDateTime(entry.createdAt)}
                        </span>{" "}
                        {entry.createdByName}:{" "}
                        {isReversal
                            ? `${t("pdv.openAccounts.settle.reversal")} ${formatCurrency(entry.keptAmount)}`
                            : `${formatCurrency(entry.keptAmount)} · ${t(`pdv.openAccounts.settle.methods.${entry.paymentMethod}`)}`}
                        {entry.discountAmount > 0 &&
                            ` · ${t("pdv.openAccounts.discount").toLowerCase()} ${formatCurrency(entry.discountAmount)}`}
                        {entry.tipAmount > 0 &&
                            ` · ${t("pdv.openAccounts.tip").toLowerCase()} ${formatCurrency(entry.tipAmount)}`}
                        {entry.changeAmount > 0 &&
                            ` · ${t("pdv.openAccounts.settle.changeBadge", { amount: formatCurrency(entry.changeAmount) })}`}
                        {entry.shortageAmount > 0 &&
                            ` · ${t("pdv.openAccounts.settle.shortageBadge", { amount: formatCurrency(entry.shortageAmount) })}`}
                        {entry.correctsSettlementId &&
                            ` · ${t("pdv.openAccounts.settle.correctsBadge")}`}
                        {wasReversed && ` · ${t("pdv.openAccounts.settle.reversedBadge")}`}
                        {entry.note && ` · ${entry.note}`}
                        {entry.complaint &&
                            ` · ${t("pdv.openAccounts.settle.complaintBadge", { text: entry.complaint })}`}
                        {entry.reason && ` · ${entry.reason}`}
                    </p>
                    {canManage && !isReversal && !wasReversed && done === null && (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                                setReversingId(reversingId === entry.id ? null : entry.id);
                                setReverseReason("");
                                setError(null);
                            }}
                            className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-pdv-line px-2 text-[11px] font-black text-pdv-fg transition hover:border-pdv-gold disabled:opacity-40"
                        >
                            <RotateCcw className="size-3.5" />
                            {t("pdv.openAccounts.settle.reverse")}
                        </button>
                    )}
                </div>
                {reversingId === entry.id && (
                    <div className="mt-2 flex gap-2">
                        <input
                            type="text"
                            value={reverseReason}
                            onChange={(event) => setReverseReason(event.target.value)}
                            maxLength={500}
                            placeholder={t("pdv.openAccounts.settle.reverseReasonPlaceholder")}
                            aria-label={t("pdv.openAccounts.settle.reverseReason")}
                            className="h-10 min-w-0 flex-1 rounded-xl border border-pdv-line bg-pdv-input px-3 text-sm font-semibold text-pdv-input-fg outline-none placeholder:text-pdv-input-fg/40 focus:border-red-400"
                        />
                        <button
                            type="button"
                            disabled={busy || reverseReason.trim().length < 3}
                            onClick={() => void reverse(entry.id, reverseReason)}
                            className="h-10 shrink-0 rounded-xl bg-red-500 px-3 text-xs font-black text-white transition hover:brightness-110 disabled:opacity-40"
                        >
                            {t("pdv.openAccounts.settle.reverseConfirm")}
                        </button>
                    </div>
                )}
            </li>
        );
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label={t("pdv.openAccounts.settle.aria", { title })}
            onClick={() => !busy && onClose()}
        >
            <div
                className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-pdv-line bg-pdv-panel p-5 shadow-2xl sm:rounded-3xl"
                onClick={(event) => event.stopPropagation()}
            >
                <header className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="truncate font-[family-name:var(--font-bricolage)] text-xl font-black text-pdv-fg">
                            {title}
                        </h2>
                        <p className="text-xs font-semibold text-pdv-fg/60">
                            {chargeSubtitle(charge, t)}
                            {charge.customerPhone && ` · ${charge.customerPhone}`} ·{" "}
                            {t("pdv.openAccounts.settle.openedAgo", {
                                elapsed: chargeElapsedLabel(charge, t),
                            })}{" "}
                            · {t(`pdv.openAccounts.status.${charge.paymentStatus}`)}
                            {charge.orders.length > 1 &&
                                ` · ${t("pdv.openAccounts.settle.orders", { count: charge.orders.length })}`}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label={t("pdv.openAccounts.settle.close")}
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pdv-line text-pdv-fg/70 transition hover:text-pdv-fg disabled:opacity-40"
                    >
                        <X className="size-5" />
                    </button>
                </header>

                {detail.isLoading && !detail.data ? (
                    <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-pdv-fg/50">
                        <LoaderCircle className="size-4 animate-spin" />
                        {t("pdv.openAccounts.settle.loadingDetail")}
                    </p>
                ) : detail.isError ? (
                    <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-3 py-2.5 text-xs font-semibold text-red-400">
                        {detail.error instanceof Error
                            ? detail.error.message
                            : t("pdv.openAccounts.settle.detailError")}
                    </p>
                ) : (
                    detail.data &&
                    detail.data.items.length > 0 && (
                        <ul className="mt-3 max-h-32 space-y-1 overflow-y-auto rounded-xl bg-pdv-line/60 px-3 py-2.5">
                            {detail.data.items.map((item) => (
                                <li
                                    key={item.id}
                                    className="flex justify-between gap-2 text-xs font-semibold text-pdv-fg/80"
                                >
                                    <span className="min-w-0">
                                        <span className="block truncate">
                                            {item.quantity}× {item.productName}
                                        </span>
                                        {item.composition &&
                                            itemCompositionLines(item.composition).map((line) => (
                                                <span
                                                    key={line}
                                                    className="block truncate text-[11px] font-medium text-pdv-fg/50"
                                                >
                                                    {line}
                                                </span>
                                            ))}
                                    </span>
                                    <span className="shrink-0 font-mono">
                                        {formatCurrency(item.subtotal)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )
                )}

                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {[
                        [t("pdv.openAccounts.total"), charge.total],
                        [t("pdv.openAccounts.paid"), charge.paidAmount],
                        [t("pdv.openAccounts.remaining"), charge.remainingAmount],
                    ].map(([label, value]) => (
                        <div key={label as string} className="rounded-xl bg-pdv-line/60 px-2 py-2.5">
                            <dt className={labelClass}>{label}</dt>
                            <dd className="font-[family-name:var(--font-bricolage)] text-lg font-black leading-tight text-pdv-fg">
                                {formatCurrency(value as number)}
                            </dd>
                        </div>
                    ))}
                </dl>
                {(charge.discountAmount > 0 || charge.tipAmount > 0) && (
                    <p className="mt-2 text-center font-mono text-[10px] font-bold text-pdv-fg/50">
                        {charge.discountAmount > 0 &&
                            `${t("pdv.openAccounts.discount")} ${formatCurrency(charge.discountAmount)}`}
                        {charge.discountAmount > 0 && charge.tipAmount > 0 && " · "}
                        {charge.tipAmount > 0 &&
                            `${t("pdv.openAccounts.tip")} ${formatCurrency(charge.tipAmount)}`}
                    </p>
                )}

                {error && (
                    <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2.5 text-xs font-semibold text-red-400">
                        {error}
                    </p>
                )}

                {!readOnly && (
                    <>
                        <div
                            className="mt-4 grid grid-cols-5 gap-1.5"
                            role="radiogroup"
                            aria-label={t("pdv.openAccounts.settle.method")}
                        >
                            {METHODS.map(({ method: option, icon: Icon }) => (
                                <button
                                    key={option}
                                    type="button"
                                    role="radio"
                                    aria-checked={method === option}
                                    onClick={() => setMethod(option)}
                                    className={`flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-0.5 text-[11px] font-black transition ${
                                        method === option
                                            ? "border-orange bg-orange text-white"
                                            : "border-pdv-line bg-pdv-field text-pdv-fg hover:border-pdv-gold/60"
                                    }`}
                                >
                                    <Icon className="size-4" />
                                    {t(`pdv.openAccounts.settle.methods.${option}`)}
                                </button>
                            ))}
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                            {moneyField(
                                t("pdv.openAccounts.settle.applied"),
                                appliedInput,
                                setAppliedInput,
                                moneyInput(math.applied),
                            )}
                            {moneyField(
                                t("pdv.openAccounts.settle.received"),
                                receivedInput,
                                setReceivedInput,
                                moneyInput(math.due),
                            )}
                        </div>
                        <div className="mt-1.5 flex gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setAppliedInput("");
                                    setReceivedInput("");
                                    setAcceptShortage(false);
                                }}
                                className="h-9 flex-1 rounded-xl border border-pdv-line text-xs font-black text-pdv-fg transition hover:border-pdv-gold"
                            >
                                {t("pdv.openAccounts.settle.totalShortcut")}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setAppliedInput(
                                        moneyInput(
                                            roundMoney(Math.max(0, charge.remainingAmount - discount) / 2),
                                        ),
                                    );
                                    setReceivedInput("");
                                    setAcceptShortage(false);
                                }}
                                className="h-9 flex-1 rounded-xl border border-pdv-line text-xs font-black text-pdv-fg transition hover:border-pdv-gold"
                            >
                                {t("pdv.openAccounts.settle.halfShortcut")}
                            </button>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                            {moneyField(
                                `${t("pdv.openAccounts.discount")} (R$)`,
                                discountInput,
                                setDiscountInput,
                                "0,00",
                            )}
                            <label className="block">
                                <span className={labelClass}>{t("pdv.openAccounts.tip")} (R$)</span>
                                <span className="mt-1 flex gap-1.5">
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={tipInput}
                                        placeholder="0,00"
                                        onChange={(event) =>
                                            setTipInput(
                                                event.target.value.replace(/[^\d,.]/g, "").slice(0, 12),
                                            )
                                        }
                                        onFocus={(event) => event.target.select()}
                                        aria-label={t("pdv.openAccounts.tip")}
                                        className={inputClass}
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setTipInput(
                                                moneyInput(
                                                    roundMoney(
                                                        Math.max(0, charge.remainingAmount - discount) * 0.1,
                                                    ),
                                                ),
                                            )
                                        }
                                        className="h-11 shrink-0 rounded-xl border border-pdv-line px-2.5 text-xs font-black text-pdv-fg transition hover:border-pdv-gold"
                                    >
                                        +10%
                                    </button>
                                </span>
                            </label>
                        </div>
                        {math.discountTooBig && (
                            <p role="alert" className="mt-1.5 text-[11px] font-bold text-red-400">
                                {t("pdv.openAccounts.settle.invalidDiscount")}
                            </p>
                        )}
                        {math.appliedTooBig && (
                            <p role="alert" className="mt-1.5 text-[11px] font-bold text-red-400">
                                {t("pdv.openAccounts.settle.invalidApplied")}
                            </p>
                        )}
                        {discountAboveCap && !canManage && (
                            <p className="mt-1.5 text-[11px] font-bold text-pdv-warn">
                                {t("pdv.openAccounts.settle.managerOnly")}
                            </p>
                        )}

                        <div
                            className={`mt-3 flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 ${
                                math.shortage > 0
                                    ? "bg-red-500/10"
                                    : math.remainingAfter > 0
                                      ? "bg-pdv-warn/10"
                                      : "bg-pdv-ok/10"
                            }`}
                            aria-live="polite"
                        >
                            <span className={labelClass}>
                                {math.change > 0
                                    ? t("pdv.openAccounts.settle.change")
                                    : math.shortage > 0
                                      ? t("pdv.openAccounts.settle.shortage")
                                      : math.remainingAfter > 0
                                        ? t("pdv.openAccounts.settle.remainingAfter", {
                                              amount: formatCurrency(math.remainingAfter),
                                          })
                                        : t("pdv.openAccounts.settle.settlesAccount")}
                            </span>
                            <strong
                                className={`font-[family-name:var(--font-bricolage)] text-2xl font-black leading-none ${
                                    math.shortage > 0
                                        ? "text-red-400"
                                        : math.remainingAfter > 0 && math.change === 0
                                          ? "text-pdv-warn"
                                          : "text-pdv-ok"
                                }`}
                            >
                                {formatCurrency(
                                    math.change > 0
                                        ? math.change
                                        : math.shortage > 0
                                          ? math.shortage
                                          : math.remainingAfter > 0
                                            ? math.remainingAfter
                                            : math.due,
                                )}
                            </strong>
                        </div>
                        {math.change > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setTipInput(moneyInput(roundMoney(tip + math.change)));
                                    setReceivedInput("");
                                }}
                                className="mt-1.5 w-full text-center text-[11px] font-bold text-pdv-gold underline"
                            >
                                {t("pdv.openAccounts.settle.overpaidTip", {
                                    amount: formatCurrency(math.change),
                                })}
                            </button>
                        )}
                        {math.shortage > 0 && (
                            <div className="mt-2 space-y-2">
                                <label
                                    className={`flex items-start gap-2 rounded-xl border border-red-400/40 px-3 py-2.5 text-xs font-bold text-pdv-fg ${canManage ? "" : "opacity-60"}`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={acceptShortage}
                                        disabled={!canManage}
                                        onChange={(event) => setAcceptShortage(event.target.checked)}
                                        className="mt-0.5 size-4 shrink-0 accent-orange"
                                    />
                                    <span>
                                        {t("pdv.openAccounts.settle.acceptShortage", {
                                            amount: formatCurrency(math.shortage),
                                        })}
                                        <span className="block text-[11px] font-semibold text-pdv-fg/60">
                                            {t("pdv.openAccounts.settle.acceptShortageHint")}
                                        </span>
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAppliedInput(
                                            moneyInput(
                                                roundMoney(Math.max(0, math.received - tip)),
                                            ),
                                        );
                                        setAcceptShortage(false);
                                    }}
                                    className="h-10 w-full rounded-xl border border-pdv-line text-xs font-black text-pdv-fg transition hover:border-pdv-gold"
                                >
                                    {t("pdv.openAccounts.settle.registerPartial")}
                                </button>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => void settle()}
                            disabled={submitDisabled}
                            className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange font-[family-name:var(--font-bricolage)] text-base font-black text-white shadow-lg shadow-orange-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {busy ? (
                                <LoaderCircle className="size-5 animate-spin" />
                            ) : math.shortage > 0 ? (
                                t("pdv.openAccounts.settle.submitShortage", {
                                    amount: formatCurrency(math.received),
                                })
                            ) : math.remainingAfter > 0 ? (
                                t("pdv.openAccounts.settle.submitPartial", {
                                    amount: formatCurrency(math.due),
                                })
                            ) : (
                                t("pdv.openAccounts.settle.submitSettle", {
                                    amount: formatCurrency(math.due),
                                })
                            )}
                        </button>
                        {math.empty && (
                            <p className="mt-1.5 text-center text-[11px] font-semibold text-pdv-fg/50">
                                {t("pdv.openAccounts.settle.invalidEmpty")}
                            </p>
                        )}

                    </>
                )}

                {done && (
                    <div className="mt-4 rounded-xl bg-pdv-ok/10 px-3.5 py-3" aria-live="polite">
                        <p className="flex items-center gap-2 text-sm font-black text-pdv-ok">
                            <CheckCircle2 className="size-5 shrink-0" /> {done.text}
                        </p>
                        <div className="mt-3 flex gap-2">
                            {done.correction && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                        onLaunchCorrection(
                                            done.correction!.charge,
                                            done.correction!.correctsSettlementId,
                                        )
                                    }
                                    className="h-11 flex-1 rounded-xl border border-pdv-line text-xs font-black text-pdv-fg transition hover:border-pdv-gold disabled:opacity-40"
                                >
                                    {t("pdv.openAccounts.settle.launchCorrection")}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={onClose}
                                className="h-11 flex-1 rounded-xl bg-orange text-xs font-black text-white transition hover:brightness-110"
                            >
                                {t("pdv.openAccounts.settle.backToPos")}
                            </button>
                        </div>
                    </div>
                )}

                {(!readOnly || done?.settlementId || settlements.length > 0) && (
                    <details className="group mt-3 rounded-xl border border-pdv-line">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
                            <span>
                                <span className="block text-xs font-black text-pdv-fg">
                                    {t("pdv.openAccounts.settle.moreOptions")}
                                </span>
                                <span className="block text-[11px] font-semibold text-pdv-fg/50">
                                    {t("pdv.openAccounts.settle.moreOptionsHint")}
                                </span>
                            </span>
                            <ChevronDown className="size-5 shrink-0 text-pdv-fg/50 transition group-open:rotate-180" />
                        </summary>
                        <div className="border-t border-pdv-line px-3.5 pb-3.5">
                            {!readOnly && (
                                <>
                        <label className="mt-3 block">
                            <span className={labelClass}>{t("pdv.openAccounts.settle.note")}</span>
                            <textarea
                                value={note}
                                onChange={(event) => setNote(event.target.value)}
                                rows={2}
                                maxLength={500}
                                placeholder={t("pdv.openAccounts.settle.notePlaceholder")}
                                className="mt-1 w-full resize-none rounded-xl border border-pdv-line bg-pdv-input px-3 py-2.5 text-sm text-pdv-input-fg outline-none placeholder:text-pdv-input-fg/40 focus:border-pdv-gold"
                            />
                        </label>
                            <label className="mt-2 block">
                                <span className={labelClass}>
                                    {t("pdv.openAccounts.settle.complaint")}
                                </span>
                                <textarea
                                    value={complaint}
                                    onChange={(event) => setComplaint(event.target.value)}
                                    rows={2}
                                    maxLength={500}
                                    placeholder={t("pdv.openAccounts.settle.complaintPlaceholder")}
                                    className="mt-1 w-full resize-none rounded-xl border border-red-400/40 bg-pdv-input px-3 py-2.5 text-sm text-pdv-input-fg outline-none placeholder:text-pdv-input-fg/40 focus:border-red-400"
                                />
                            </label>

                        {canManage ? (
                            cancelOpen ? (
                                <div className="mt-3 rounded-xl border border-red-400/40 p-3">
                                    <label className="block">
                                        <span className={labelClass}>
                                            {t("pdv.openAccounts.settle.cancelReason")}
                                        </span>
                                        <input
                                            type="text"
                                            value={cancelReason}
                                            onChange={(event) => setCancelReason(event.target.value)}
                                            maxLength={500}
                                            placeholder={t(
                                                "pdv.openAccounts.settle.cancelReasonPlaceholder",
                                            )}
                                            className="mt-1 h-11 w-full rounded-xl border border-pdv-line bg-pdv-input px-3 text-sm font-semibold text-pdv-input-fg outline-none placeholder:text-pdv-input-fg/40 focus:border-red-400"
                                        />
                                    </label>
                                    <div className="mt-2 flex gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setCancelOpen(false)}
                                            className="h-11 flex-1 rounded-xl border border-pdv-line text-xs font-black text-pdv-fg"
                                        >
                                            {t("pdv.openAccounts.settle.back")}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void cancelAccount()}
                                            disabled={busy || cancelReason.trim().length < 3}
                                            className="h-11 flex-1 rounded-xl bg-red-500 text-xs font-black text-white transition hover:brightness-110 disabled:opacity-40"
                                        >
                                            {t("pdv.openAccounts.settle.cancelConfirm")}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setCancelOpen(true)}
                                    className="mt-2 h-10 w-full text-xs font-bold text-red-400 transition hover:underline"
                                >
                                    {t("pdv.openAccounts.settle.cancelAccount")}
                                </button>
                            )
                        ) : (
                            <p className="mt-2 text-center text-[11px] font-semibold text-pdv-fg/50">
                                {t("pdv.openAccounts.settle.cancelAccount")} —{" "}
                                {t("pdv.openAccounts.settle.managerOnly")}
                            </p>
                        )}
                                </>
                            )}
                        {done?.settlementId && canManage && reversingId !== done.settlementId && (
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                    setReversingId(done.settlementId);
                                    setReverseReason("");
                                    setError(null);
                                }}
                                className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-pdv-line text-xs font-black text-pdv-fg transition hover:border-pdv-gold disabled:opacity-40"
                            >
                                <RotateCcw className="size-4" />
                                {t("pdv.openAccounts.settle.reverseLast")}
                            </button>
                        )}
                        {done?.settlementId && reversingId === done.settlementId && (
                        <div className="mt-3 flex gap-2">
                                <input
                                    type="text"
                                    value={reverseReason}
                                    onChange={(event) => setReverseReason(event.target.value)}
                                    maxLength={500}
                                    placeholder={t("pdv.openAccounts.settle.reverseReasonPlaceholder")}
                                    aria-label={t("pdv.openAccounts.settle.reverseReason")}
                                    className="h-11 min-w-0 flex-1 rounded-xl border border-pdv-line bg-pdv-input px-3 text-sm font-semibold text-pdv-input-fg outline-none placeholder:text-pdv-input-fg/40 focus:border-red-400"
                                />
                                <button
                                    type="button"
                                    disabled={busy || reverseReason.trim().length < 3}
                                    onClick={() =>
                                        void reverse(done.settlementId as string, reverseReason)
                                    }
                                    className="h-11 shrink-0 rounded-xl bg-red-500 px-3 text-xs font-black text-white transition hover:brightness-110 disabled:opacity-40"
                                >
                                    {t("pdv.openAccounts.settle.reverseConfirm")}
                                </button>
                            </div>
                        )}
                    {settlements.length > 0 && (
                    <section aria-label={t("pdv.openAccounts.settle.history")} className="mt-4">
                        <h3 className={labelClass}>{t("pdv.openAccounts.settle.history")}</h3>
                        <ul className="mt-1.5 space-y-1.5">{settlements.map(historyEntry)}</ul>
                    </section>
                )}
                        </div>
                    </details>
                )}
            </div>
        </div>
    );
}
