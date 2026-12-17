import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import { isOpenCharge, mergeCharges } from "@/lib/pdv-open-accounts";
import type {
    CancelPosChargeResult,
    CreatePosSettlementInput,
    CreatePosSettlementResult,
    PosCharge,
    PosChargeDetail,
    PosChargeType,
    PosPaymentStatus,
    ReversePosSettlementResult,
} from "@/types/pos-settlement";
import { cashRegisterQueryKey } from "@/features/cash-registers/hooks/useCashRegister";
import { financialQueryKey } from "@/features/financial/hooks/useFinancialEntries";
import { ordersQueryKey } from "@/features/orders/hooks/useOrders";
import { productsQueryKey } from "@/features/products/hooks/useProducts";
import { salesQueryKey } from "@/features/sales/hooks/useSales";
import { stockQueryKey } from "@/features/stock/hooks/useStockOverview";
import { tablesQueryKey } from "@/features/tables/hooks/useTables";

/**
 * Baixa posterior do PDV: coluna de contas abertas e fechamento rápido
 * sobre o contrato real `/pos-settlements` (tipos em
 * types/pos-settlement.ts). A coluna fica aberta o turno todo no pico,
 * então as listas atualizam sozinhas a cada 15s, também em segundo
 * plano, como a fila da cozinha (KDS).
 */

export const posSettlementsQueryKey = ["pos-settlements"] as const;

/** Filtro da coluna: abertas (padrão), pagas, canceladas ou tudo. */
export type PosChargesFilter = "OPEN" | "PAID" | "CANCELLED" | "ALL";

const POLLING = {
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    staleTime: 0,
} as const;

function chargesPath(paymentStatus?: PosPaymentStatus): string {
    return paymentStatus
        ? `/pos-settlements/charges?paymentStatus=${paymentStatus}`
        : "/pos-settlements/charges";
}

function useChargesByStatus(paymentStatus: PosPaymentStatus | undefined, enabled: boolean) {
    return useQuery<PosCharge[], Error>({
        queryKey: [...posSettlementsQueryKey, "charges", paymentStatus ?? "OPEN"],
        queryFn: () => apiRequest<PosCharge[]>(chargesPath(paymentStatus)),
        enabled,
        ...POLLING,
    });
}

/**
 * Contas da coluna conforme o filtro. Sem filtro o servidor só devolve
 * PENDING/PARTIALLY_PAID; pagas/canceladas são consultas próprias e só
 * buscam quando o filtro pede (histórico não pesa no polling do pico).
 * O total em aberto do cabeçalho vem sempre da lista de abertas.
 */
export function usePosCharges(filter: PosChargesFilter) {
    const open = useChargesByStatus(undefined, true);
    const paid = useChargesByStatus("PAID", filter === "PAID" || filter === "ALL");
    const cancelled = useChargesByStatus("CANCELLED", filter === "CANCELLED" || filter === "ALL");

    const openCharges = useMemo(
        () => mergeCharges((open.data ?? []).filter(isOpenCharge)),
        [open.data],
    );
    const charges = useMemo(() => {
        if (filter === "OPEN") return openCharges;
        if (filter === "PAID") return mergeCharges(paid.data ?? []);
        if (filter === "CANCELLED") return mergeCharges(cancelled.data ?? []);
        return mergeCharges(openCharges, paid.data ?? [], cancelled.data ?? []);
    }, [filter, openCharges, paid.data, cancelled.data]);

    const settledQuery = filter === "PAID" ? paid : filter === "CANCELLED" ? cancelled : null;
    const error = open.error ?? settledQuery?.error ?? (filter === "ALL" ? (paid.error ?? cancelled.error) : null);

    return {
        charges,
        openCharges,
        openTotal: openCharges.reduce((sum, charge) => sum + charge.remainingAmount, 0),
        isLoading: open.isLoading || (settledQuery?.isLoading ?? false),
        isError: Boolean(error),
        error,
        refetch: () => {
            void open.refetch();
            if (filter === "PAID" || filter === "ALL") void paid.refetch();
            if (filter === "CANCELLED" || filter === "ALL") void cancelled.refetch();
        },
    };
}

/** Detalhe da conta (itens + histórico de baixas) para o fechamento. */
export function usePosChargeDetail(chargeType: PosChargeType | null, targetId: string | null) {
    return useQuery<PosChargeDetail, Error>({
        queryKey: [...posSettlementsQueryKey, "charge", chargeType, targetId],
        queryFn: () =>
            apiRequest<PosChargeDetail>(`/pos-settlements/charges/${chargeType}/${targetId}`),
        enabled: Boolean(chargeType && targetId),
        staleTime: 0,
        refetchOnMount: "always",
    });
}

function useInvalidateAfterSettlement() {
    const queryClient = useQueryClient();
    return () =>
        void Promise.all([
            queryClient.invalidateQueries({ queryKey: posSettlementsQueryKey }),
            queryClient.invalidateQueries({ queryKey: tablesQueryKey }),
            queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
            queryClient.invalidateQueries({ queryKey: salesQueryKey }),
            queryClient.invalidateQueries({ queryKey: stockQueryKey }),
            queryClient.invalidateQueries({ queryKey: productsQueryKey }),
            queryClient.invalidateQueries({ queryKey: financialQueryKey }),
            queryClient.invalidateQueries({ queryKey: cashRegisterQueryKey }),
            queryClient.invalidateQueries({ queryKey: ["analytics"] }),
        ]);
}

/**
 * Baixa total/parcial da conta. Erros do servidor (400/403/404/409)
 * sobem como vieram, em pt-BR, para a tela mostrar sem fingir sucesso.
 */
export function usePayPosCharge() {
    const invalidate = useInvalidateAfterSettlement();
    return useMutation<CreatePosSettlementResult, Error, CreatePosSettlementInput>({
        mutationFn: ({ chargeType, targetId, ...body }) =>
            apiRequest<CreatePosSettlementResult>(
                `/pos-settlements/charges/${chargeType}/${targetId}/payments`,
                { method: "POST", body: JSON.stringify(body) },
            ),
        onSuccess: invalidate,
    });
}

/** Estorna uma baixa (gestor), reabrindo a conta com rastro. */
export function useReversePosSettlement() {
    const invalidate = useInvalidateAfterSettlement();
    return useMutation<
        ReversePosSettlementResult,
        Error,
        { settlementId: string; idempotencyKey: string; reason: string }
    >({
        mutationFn: ({ settlementId, idempotencyKey, reason }) =>
            apiRequest<ReversePosSettlementResult>(`/pos-settlements/${settlementId}/reverse`, {
                method: "POST",
                body: JSON.stringify({ idempotencyKey, reason }),
            }),
        onSuccess: invalidate,
    });
}

/** Cancela a conta com motivo (gestor), estornando as baixas líquidas. */
export function useCancelPosCharge() {
    const invalidate = useInvalidateAfterSettlement();
    return useMutation<
        CancelPosChargeResult,
        Error,
        { chargeType: PosChargeType; targetId: string; idempotencyKey: string; reason: string }
    >({
        mutationFn: ({ chargeType, targetId, idempotencyKey, reason }) =>
            apiRequest<CancelPosChargeResult>(
                `/pos-settlements/charges/${chargeType}/${targetId}/cancel`,
                { method: "POST", body: JSON.stringify({ idempotencyKey, reason }) },
            ),
        onSuccess: invalidate,
    });
}
