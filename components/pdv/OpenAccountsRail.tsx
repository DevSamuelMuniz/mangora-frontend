"use client";

import { useEffect, useState } from "react";
import { ReceiptText, ShoppingBag, Store, Truck, Utensils } from "lucide-react";

import { useFormatters, useT } from "@/i18n/provider";
import { isOpenCharge, isStaleCharge } from "@/lib/pdv-open-accounts";
import type { PosChargesFilter } from "@/features/pos-settlements/hooks/usePosSettlements";
import type { PosCharge, PosPaymentStatus } from "@/types/pos-settlement";
import { chargeElapsedLabel, chargeSubtitle, chargeTitle } from "./charge-labels";

/**
 * Coluna da direita do PDV: mesas/comandas abertas e vendas pendentes
 * (balcão, retirada, delivery, fiado) sempre visíveis, com status
 * pago/pendente/parcial/cancelado, total/restante, tempo aberto e
 * cliente/mesa. Um clique abre o fechamento rápido. A lista se atualiza
 * sozinha (polling de 15s no hook) e o tempo decorrido anda sem reload.
 */

const STATUS_STYLE: Record<PosPaymentStatus, string> = {
    PENDING: "bg-pdv-warn/15 text-pdv-warn",
    PARTIALLY_PAID: "bg-orange/15 text-orange",
    PAID: "bg-pdv-ok/15 text-pdv-ok",
    CANCELLED: "bg-red-500/15 text-red-400",
};

function KindIcon({ charge }: { charge: PosCharge }) {
    const className = "size-4 shrink-0 text-pdv-gold";
    if (charge.chargeType === "TABLE" || charge.fulfillment === "ON_SITE")
        return <Utensils className={className} />;
    if (charge.chargeType === "SALE") return <ReceiptText className={className} />;
    if (charge.fulfillment === "DELIVERY") return <Truck className={className} />;
    if (charge.fulfillment === "PICKUP") return <ShoppingBag className={className} />;
    return <Store className={className} />;
}

export default function OpenAccountsRail({
    charges,
    openCount,
    openTotal,
    filter,
    onFilterChange,
    loading,
    error,
    onRetry,
    selectedId,
    onSelect,
}: {
    charges: PosCharge[];
    openCount: number;
    openTotal: number;
    filter: PosChargesFilter;
    onFilterChange: (filter: PosChargesFilter) => void;
    loading: boolean;
    /** Mensagem do servidor quando a lista não carregou; nunca finge vazio. */
    error: string | null;
    onRetry: () => void;
    selectedId: string | null;
    onSelect: (charge: PosCharge) => void;
}) {
    const { formatCurrency, formatDate } = useFormatters();
    const t = useT();
    const [now, setNow] = useState(() => new Date());

    // Relógio da coluna: o "há X min" anda sozinho na tela aberta.
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30_000);
        return () => clearInterval(timer);
    }, []);

    const filters: { id: PosChargesFilter; label: string }[] = [
        { id: "OPEN", label: t("pdv.openAccounts.filters.open") },
        { id: "ALL", label: t("pdv.openAccounts.filters.all") },
        { id: "PAID", label: t("pdv.openAccounts.filters.paid") },
        { id: "CANCELLED", label: t("pdv.openAccounts.filters.cancelled") },
    ];
    const emptyText =
        filter === "PAID"
            ? t("pdv.openAccounts.emptyPaid")
            : filter === "CANCELLED"
              ? t("pdv.openAccounts.emptyCancelled")
              : t("pdv.openAccounts.emptyOpen");

    return (
        <section
            aria-label={t("pdv.openAccounts.aria")}
            className="flex min-h-0 w-full flex-1 flex-col rounded-2xl border border-pdv-line bg-pdv-panel"
        >
            <header className="flex items-center justify-between gap-2 px-3.5 pb-2 pt-3.5">
                <h2 className="font-[family-name:var(--font-bricolage)] text-sm font-black uppercase tracking-wide text-pdv-fg">
                    {t("pdv.openAccounts.title")}
                </h2>
                <span className="rounded-full bg-pdv-line px-2.5 py-1 font-mono text-[10px] font-bold text-pdv-fg/70">
                    {openCount} · {formatCurrency(openTotal)}
                </span>
            </header>

            <div
                className="grid grid-cols-4 gap-1 px-3.5 pb-2.5"
                role="group"
                aria-label={t("pdv.openAccounts.filterAria")}
            >
                {filters.map(({ id, label }) => (
                    <button
                        key={id}
                        type="button"
                        aria-pressed={filter === id}
                        onClick={() => onFilterChange(id)}
                        className={`h-8 truncate rounded-lg px-1 text-[10px] font-black transition ${
                            filter === id
                                ? "bg-pdv-gold text-ink"
                                : "bg-pdv-line text-pdv-fg/60 hover:text-pdv-fg"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {error && charges.length > 0 && (
                <p role="alert" className="mx-3.5 mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-400">
                    {error}
                </p>
            )}

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-2.5 pb-3">
                {loading && !charges.length ? (
                    <p className="px-2 py-6 text-center font-mono text-xs text-pdv-fg/50">
                        {t("pdv.openAccounts.loading")}
                    </p>
                ) : error && !charges.length ? (
                    <div className="px-2 py-6 text-center">
                        <p role="alert" className="text-xs font-semibold leading-5 text-red-400">
                            {error}
                        </p>
                        <button
                            type="button"
                            onClick={onRetry}
                            className="mt-3 h-9 rounded-xl border border-pdv-line px-4 text-xs font-black text-pdv-fg transition hover:border-pdv-gold"
                        >
                            {t("pdv.openAccounts.retry")}
                        </button>
                    </div>
                ) : charges.length ? (
                    charges.map((charge) => {
                        const settled = !isOpenCharge(charge);
                        const stale = isStaleCharge(charge, now);
                        return (
                            <button
                                key={charge.id}
                                type="button"
                                onClick={() => onSelect(charge)}
                                aria-current={selectedId === charge.id || undefined}
                                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                                    selectedId === charge.id
                                        ? "border-orange bg-orange/10"
                                        : "border-transparent bg-pdv-line/60 hover:border-pdv-gold/50"
                                } ${settled ? "opacity-60" : ""}`}
                            >
                                <span className="flex items-center gap-2">
                                    <KindIcon charge={charge} />
                                    <span className="min-w-0 flex-1 truncate text-[13px] font-black text-pdv-fg">
                                        {chargeTitle(charge, t)}
                                    </span>
                                    <span
                                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-wide ${STATUS_STYLE[charge.paymentStatus]}`}
                                    >
                                        {t(`pdv.openAccounts.status.${charge.paymentStatus}`)}
                                    </span>
                                </span>
                                <span className="mt-1 flex items-baseline justify-between gap-2">
                                    <span className="min-w-0 truncate text-[11px] font-semibold text-pdv-fg/60">
                                        {chargeSubtitle(charge, t)}
                                        {charge.itemsCount > 0 &&
                                            ` · ${t("pdv.cart.items", { count: charge.itemsCount })}`}
                                        {charge.dueDate &&
                                            isOpenCharge(charge) &&
                                            ` · ${t("pdv.openAccounts.due", { date: formatDate(charge.dueDate) })}`}
                                    </span>
                                    <span
                                        className={`shrink-0 font-mono text-[10px] font-bold ${stale ? "text-red-400" : "text-pdv-fg/50"}`}
                                    >
                                        {chargeElapsedLabel(charge, t, now)}
                                    </span>
                                </span>
                                <span className="mt-0.5 flex items-baseline justify-between gap-2">
                                    <span className="font-mono text-[10px] text-pdv-fg/50">
                                        {t("pdv.openAccounts.total").toLowerCase()}{" "}
                                        {formatCurrency(charge.total)}
                                        {charge.paidAmount > 0 &&
                                            charge.paymentStatus !== "PAID" &&
                                            ` · ${t("pdv.openAccounts.paid").toLowerCase()} ${formatCurrency(charge.paidAmount)}`}
                                    </span>
                                    {charge.paymentStatus !== "CANCELLED" && (
                                        <strong className="font-[family-name:var(--font-bricolage)] text-base font-black leading-none text-pdv-fg">
                                            {formatCurrency(
                                                charge.paymentStatus === "PAID"
                                                    ? charge.paidAmount
                                                    : charge.remainingAmount,
                                            )}
                                        </strong>
                                    )}
                                </span>
                            </button>
                        );
                    })
                ) : (
                    <p className="px-2 py-6 text-center text-xs font-semibold leading-5 text-pdv-fg/50">
                        {emptyText}
                        {filter === "OPEN" && (
                            <>
                                <br />
                                {t("pdv.openAccounts.emptyOpenHint")}
                            </>
                        )}
                    </p>
                )}
            </div>
        </section>
    );
}
