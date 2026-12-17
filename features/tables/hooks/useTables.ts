import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import type { PaymentMethod } from "@/types/sale";
import type { CloseTableResult, RestaurantTable, TransferTableResult } from "@/types/table";
import { financialQueryKey } from "@/features/financial/hooks/useFinancialEntries";
import { ordersQueryKey } from "@/features/orders/hooks/useOrders";
import { salesQueryKey } from "@/features/sales/hooks/useSales";
import { stockQueryKey } from "@/features/stock/hooks/useStockOverview";

/**
 * Domínio de mesas do salão (só restaurante): grade livre/ocupada,
 * cadastro em lote, transferência/junção e fechamento da conta.
 * A conta da mesa são os pedidos abertos nela; fechar converte em venda.
 */

export const tablesQueryKey = ["tables"] as const;

/** Grade de mesas. `enabled` evita buscar fora do restaurante. */
export function useTables(enabled = true) {
  return useQuery<RestaurantTable[], Error>({
    queryKey: tablesQueryKey,
    queryFn: () => apiRequest<RestaurantTable[]>("/tables"),
    enabled,
    // Salão muda rápido no pico: a grade acompanha sem reload manual,
    // no mesmo ritmo de 15s da coluna de contas abertas do PDV.
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: "always",
  });
}

function useInvalidateTables() {
  const queryClient = useQueryClient();
  return () =>
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: tablesQueryKey }),
      queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
    ]);
}

export function useCreateTable() {
  const invalidate = useInvalidateTables();
  return useMutation<RestaurantTable, Error, { name: string; seats?: number }>({
    mutationFn: (payload) =>
      apiRequest<RestaurantTable>("/tables", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });
}

/** Cadastra várias mesas de uma vez (ex.: 10 mesas numeradas). */
export function useCreateTablesBulk() {
  const invalidate = useInvalidateTables();
  return useMutation<RestaurantTable[], Error, { quantity: number }>({
    mutationFn: (payload) =>
      apiRequest<RestaurantTable[]>("/tables/bulk", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });
}

export function useUpdateTable() {
  const invalidate = useInvalidateTables();
  return useMutation<
    RestaurantTable,
    Error,
    { id: string; name?: string; seats?: number | null; active?: boolean; sortOrder?: number }
  >({
    mutationFn: ({ id, ...payload }) =>
      apiRequest<RestaurantTable>(`/tables/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    onSuccess: invalidate,
  });
}

/** Move/junta os pedidos abertos de uma mesa para outra. */
export function useTransferTable() {
  const invalidate = useInvalidateTables();
  return useMutation<TransferTableResult, Error, { id: string; targetTableId: string }>({
    mutationFn: ({ id, targetTableId }) =>
      apiRequest<TransferTableResult>(`/tables/${id}/transfer`, {
        method: "POST",
        body: JSON.stringify({ targetTableId }),
      }),
    onSuccess: invalidate,
  });
}

export function useCloseTable() {
  const queryClient = useQueryClient();
  return useMutation<CloseTableResult, Error, { id: string; paymentMethod: PaymentMethod }>({
    mutationFn: ({ id, paymentMethod }) =>
      apiRequest<CloseTableResult>(`/tables/${id}/close`, {
        method: "POST",
        body: JSON.stringify({ paymentMethod }),
      }),
    onSuccess: () => {
      // Fechar a conta vira venda: reflete em mesas, pedidos, vendas,
      // estoque e financeiro.
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: tablesQueryKey }),
        queryClient.invalidateQueries({ queryKey: ordersQueryKey }),
        queryClient.invalidateQueries({ queryKey: salesQueryKey }),
        queryClient.invalidateQueries({ queryKey: stockQueryKey }),
        queryClient.invalidateQueries({ queryKey: financialQueryKey }),
        queryClient.invalidateQueries({ queryKey: ["analytics"] }),
      ]);
    },
  });
}
