import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import type { PaymentMethod } from "@/types/sale";
import type { Order, OrderStatus } from "@/types/order";
import { financialQueryKey } from "@/features/financial/hooks/useFinancialEntries";
import { salesQueryKey } from "@/features/sales/hooks/useSales";
import { stockQueryKey } from "@/features/stock/hooks/useStockOverview";

/**
 * Domínio de pedidos — hooks de estado de servidor.
 * Fase 5: listar, atualizar status, cancelar (libera reserva) e converter
 * em venda (com invalidação cruzada — venda gerada reflete em tudo).
 */

export const ordersQueryKey = ["orders"] as const;

export function useOrders(poll = false) {
    return useQuery<Order[], Error>({
        queryKey: ordersQueryKey,
        queryFn: () => apiRequest<Order[]>("/orders"),
        refetchInterval: poll ? 15_000 : false,
        refetchOnWindowFocus: poll ? "always" : true,
    });
}

/** Fila da cozinha (KDS): pedidos em produção, atualizando sozinha no pico. */
export function useKitchenQueue() {
    return useQuery<Order[], Error>({
        queryKey: [...ordersQueryKey, "kitchen"],
        queryFn: () => apiRequest<Order[]>("/orders/kitchen"),
        // KDS fica aberto no pico, muitas vezes sem foco: polling roda em
        // segundo plano e foco/montagem sempre buscam a fila atual, sem
        // depender de reload manual para o pedido novo aparecer.
        refetchInterval: 15_000,
        refetchIntervalInBackground: true,
        refetchOnWindowFocus: "always",
        refetchOnMount: "always",
        staleTime: 0,
    });
}

export function useCreateOrder() {
    const queryClient = useQueryClient();
    return useMutation<Order, Error, Record<string, unknown>>({
        mutationFn: (payload) => apiRequest<Order>("/orders", { method: "POST", body: JSON.stringify(payload) }),
        onSuccess: () => {
            // Pedido reserva estoque: invalida pedidos e estoque.
            void Promise.all([
                queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
                queryClient.invalidateQueries({ queryKey: stockQueryKey }),
                // Pedido de mesa ocupa a mesa e entra na conta aberta dela.
                queryClient.invalidateQueries({ queryKey: ["tables"] }),
            ]);
        },
    });
}

export function useOrderStatus(invalidateOnSuccess = true) {
    const queryClient = useQueryClient();
    return useMutation<Order, Error, { id: string; status: OrderStatus }>({
        mutationFn: ({ id, status }) =>
            apiRequest<Order>(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
        onSuccess: () => {
            if (!invalidateOnSuccess) return;
            void Promise.all([
                queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
                queryClient.invalidateQueries({ queryKey: ["tables"] }),
            ]);
        },
    });
}

export function useCancelOrder() {
    const queryClient = useQueryClient();
    return useMutation<Order, Error, { id: string; reason: string }>({
        mutationFn: ({ id, reason }) =>
            apiRequest<Order>(`/orders/${id}/cancel`, { method: "POST", body: JSON.stringify({ reason }) }),
        onSuccess: () => {
            // Cancelamento libera a reserva de estoque.
            void Promise.all([
                queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
                queryClient.invalidateQueries({ queryKey: stockQueryKey }),
                queryClient.invalidateQueries({ queryKey: ["tables"] }),
            ]);
        },
    });
}

export function useConvertOrder() {
    const queryClient = useQueryClient();
    return useMutation<Order, Error, { id: string; paymentMethod: PaymentMethod }>({
        mutationFn: ({ id, paymentMethod }) =>
            apiRequest<Order>(`/orders/${id}/convert`, { method: "POST", body: JSON.stringify({ paymentMethod }) }),
        onSuccess: () => {
            // Converter pedido cria uma venda: invalida vendas, estoque e financeiro.
            void Promise.all([
                queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
                queryClient.invalidateQueries({ queryKey: salesQueryKey }),
                queryClient.invalidateQueries({ queryKey: stockQueryKey }),
                queryClient.invalidateQueries({ queryKey: financialQueryKey }),
                queryClient.invalidateQueries({ queryKey: ["tables"] }),
                queryClient.invalidateQueries({ queryKey: ["analytics"] }),
            ]);
        },
    });
}
