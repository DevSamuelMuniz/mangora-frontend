import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import type {
  ScheduledOrder,
  ScheduledOrderAgenda,
  ScheduledOrderChecklistItem,
  ScheduledOrderInput,
  ScheduledOrderStatus,
} from "@/types/scheduled-order";

/**
 * Domínio de encomendas/pedidos programados (módulo scheduledOrders).
 * Contrato: GET /scheduled-orders/agenda?from&to, POST /scheduled-orders
 * (pode trazer capacityWarning), PATCH /:id, /:id/status, /:id/checklist.
 */

export const scheduledOrdersQueryKey = ["scheduled-orders"] as const;

/** Live board reads the same entity as the agenda, never a duplicate order. */
export function useScheduledOrderList(enabled: boolean) {
  return useQuery<ScheduledOrder[], Error>({
    queryKey: [...scheduledOrdersQueryKey, "kanban"],
    queryFn: () => apiRequest<ScheduledOrder[]>("/scheduled-orders"),
    enabled,
    refetchInterval: enabled ? 15_000 : false,
    refetchOnWindowFocus: "always",
  });
}

export function useScheduledAgenda(from: Date, to: Date) {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  return useQuery<ScheduledOrderAgenda, Error>({
    queryKey: [...scheduledOrdersQueryKey, "agenda", params.toString()],
    queryFn: () => apiRequest<ScheduledOrderAgenda>(`/scheduled-orders/agenda?${params}`),
  });
}

function useInvalidateScheduled() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: scheduledOrdersQueryKey });
}

/** POST pode responder a encomenda direta ou { order, capacityWarning }. */
export function normalizeCreatedScheduledOrder(
  payload: ScheduledOrder | { order: ScheduledOrder; capacityWarning?: string | boolean | null },
): ScheduledOrder {
  if (payload && typeof payload === "object" && "order" in payload) {
    return { ...payload.order, capacityWarning: payload.capacityWarning ?? payload.order.capacityWarning };
  }
  return payload as ScheduledOrder;
}

export function useCreateScheduledOrder() {
  const invalidate = useInvalidateScheduled();
  return useMutation<ScheduledOrder, Error, ScheduledOrderInput>({
    mutationFn: async (payload) =>
      normalizeCreatedScheduledOrder(
        await apiRequest<ScheduledOrder | { order: ScheduledOrder; capacityWarning?: string | boolean | null }>(
          "/scheduled-orders",
          { method: "POST", body: JSON.stringify(payload) },
        ),
      ),
    onSuccess: invalidate,
  });
}

export function useUpdateScheduledOrder() {
  const invalidate = useInvalidateScheduled();
  return useMutation<ScheduledOrder, Error, { id: string; payload: ScheduledOrderInput }>({
    mutationFn: ({ id, payload }) =>
      apiRequest<ScheduledOrder>(`/scheduled-orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: invalidate,
  });
}

export function useScheduledOrderStatus(invalidateOnSuccess = true) {
  const invalidate = useInvalidateScheduled();
  return useMutation<ScheduledOrder, Error, { id: string; status: ScheduledOrderStatus }>({
    mutationFn: ({ id, status }) =>
      apiRequest<ScheduledOrder>(`/scheduled-orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => { if (invalidateOnSuccess) invalidate(); },
  });
}

export function useScheduledOrderChecklist() {
  const invalidate = useInvalidateScheduled();
  return useMutation<ScheduledOrder, Error, { id: string; checklist: ScheduledOrderChecklistItem[] }>({
    mutationFn: ({ id, checklist }) =>
      apiRequest<ScheduledOrder>(`/scheduled-orders/${id}/checklist`, {
        method: "PATCH",
        body: JSON.stringify({ checklist }),
      }),
    onSuccess: invalidate,
  });
}
