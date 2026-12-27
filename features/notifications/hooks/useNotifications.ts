import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";

export type NotificationItem = {
    id: string;
    title: string;
    description: string;
    type: string;
    readAt: string | null;
    createdAt: string;
    // Rota própria do aviso (ex.: pedido do link -> Encomendas), quando o
    // backend entregar; ausência mantém o destino pelo tipo/texto.
    href?: string | null;
    link?: string | null;
    url?: string | null;
    route?: string | null;
    path?: string | null;
    actionUrl?: string | null;
    metadata?: Record<string, unknown> | null;
    data?: Record<string, unknown> | null;
};

/**
 * Domínio de notificações — hooks de estado de servidor.
 * Fase 5: carregar notificações e marcar todas como lidas (com atualização
 * otimista do cache).
 */

export const notificationsQueryKey = ["notifications"] as const;

export function useNotifications() {
    return useQuery<{ items: NotificationItem[] }, Error>({
        queryKey: notificationsQueryKey,
        queryFn: () => apiRequest<{ items: NotificationItem[] }>("/notifications"),
        refetchInterval: 30_000,
    });
}

export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient();
    return useMutation<{ updated: number }, Error, void>({
        mutationFn: () => apiRequest<{ updated: number }>("/notifications/read-all", { method: "POST" }),
        onSuccess: () => {
            // Otimista: marca como lidas no cache antes de refetch.
            queryClient.setQueryData<{ items: NotificationItem[] }>(notificationsQueryKey, (current) => {
                if (!current) return current;
                const readAt = new Date().toISOString();
                return { items: current.items.map((notification) => ({ ...notification, readAt: notification.readAt ?? readAt })) };
            });
            void queryClient.invalidateQueries({ queryKey: notificationsQueryKey });
        },
    });
}

export function useMarkNotificationRead() {
    const queryClient = useQueryClient();
    return useMutation<{ updated: number }, Error, string>({
        mutationFn: (id) => apiRequest<{ updated: number }>(`/notifications/${id}/read`, { method: "PATCH" }),
        onSuccess: (_result, id) => {
            queryClient.setQueryData<{ items: NotificationItem[] }>(notificationsQueryKey, (current) => {
                if (!current) return current;
                const readAt = new Date().toISOString();
                return { items: current.items.map((item) => item.id === id ? { ...item, readAt: item.readAt ?? readAt } : item) };
            });
        },
    });
}
