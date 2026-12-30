import { beginUnitTransition, endUnitTransition, getScopeGeneration, isScopeTransitioning, notifyContextChanged } from "@/lib/auth/unit-scope";
import { updateBillingAccess } from "@/lib/billing/access";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { AuthSession } from "@/lib/auth/types";
import { apiRequest } from "@/lib/api/client";
import type { ConsolidatedOverview, UnitGroupResponse } from "@/types/unit";

/**
 * Domínio de unidades/lojas — hooks de estado de servidor.
 * Fase 5: grupo + visão consolidada (por período) e ações de criação/troca.
 */

export const unitGroupQueryKey = ["unit-group"] as const;
export const consolidatedQueryKey = (period: string) => ["analytics-consolidated", period] as const;

export function useUnitGroup() {
    return useQuery<UnitGroupResponse, Error>({
        queryKey: unitGroupQueryKey,
        queryFn: () => apiRequest<UnitGroupResponse>("/companies/group"),
    });
}

export function useConsolidated(period: string, unitIds: string[] = []) {
    const filter = unitIds.length ? `&unitIds=${unitIds.join(",")}` : "";
    return useQuery<ConsolidatedOverview, Error>({
        queryKey: [...consolidatedQueryKey(period), unitIds.join(",")],
        queryFn: () => apiRequest<ConsolidatedOverview>(`/analytics/consolidated?period=${period}${filter}`),
    });
}

export function useCreateGroup() {
    const queryClient = useQueryClient();
    return useMutation<void, Error, { name: string }>({
        mutationFn: ({ name }) => apiRequest("/companies/group", { method: "POST", body: JSON.stringify({ name }) }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: unitGroupQueryKey });
        },
    });
}

export function useCreateUnit() {
    const queryClient = useQueryClient();
    return useMutation<void, Error, { tradeName: string; legalName?: string; document?: string | null; email?: string; copyCatalog?: boolean; segment?: string; confirmAdditionalCharge: true }>({
        mutationFn: (input) => {
            // CNPJ é opcional: vazio vai como null e não bloqueia a criação.
            // O DTO exige documento com exatamente 11 (CPF) ou 14 (CNPJ) dígitos,
            // então dígitos parciais também viram null em vez de causar 400.
            const digits = input.document?.replace(/\D/g, "") ?? "";
            const document = /^\d{11}$|^\d{14}$/.test(digits) ? digits : null;
            const email = input.email?.trim() || undefined;
            const legalName = input.legalName?.trim() || undefined;
            return apiRequest("/companies/units", {
                method: "POST",
                body: JSON.stringify({ ...input, copyCatalog:input.copyCatalog===true, document, email, legalName }),
            });
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: unitGroupQueryKey });
        },
    });
}

export function useSwitchCompany() {
    const queryClient = useQueryClient();
    return useMutation<AuthSession, Error, { membershipId: string; tradeName: string }>({
        mutationFn: async ({ membershipId, tradeName }) =>
            {
              if (isScopeTransitioning()) throw new Error("A loja já está sendo alterada.");
              beginUnitTransition(tradeName);
              const generation = getScopeGeneration();
              try { return await apiRequest<AuthSession>("/auth/switch-company", { method: "POST", body: JSON.stringify({ membershipId }) }); }
              catch (error) {
                if (getScopeGeneration() === generation) endUnitTransition();
                throw error;
              }
            },
        onSuccess: async () => {
            notifyContextChanged("unit");
            await queryClient.cancelQueries();
            queryClient.clear();
            updateBillingAccess(null);
        },
    });
}


export function useRemoveUnit() {
    const queryClient = useQueryClient();
    return useMutation<void, Error, string>({
        mutationFn: (id) => apiRequest(`/companies/units/${id}`, { method: "DELETE" }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: unitGroupQueryKey });
        },
    });
}
