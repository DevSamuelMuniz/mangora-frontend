import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import type { HalfPriceRule, PizzaCatalog, PizzaSizePrice } from "@/types/pizza-builder";

/** Catálogo do montador de pizza: leitura do PDV e cadastro da gestão. */

export const pizzaCatalogQueryKey = ["pizza-builder", "catalog"] as const;

export function usePizzaCatalog(enabled: boolean, includeInactive = false) {
  return useQuery<PizzaCatalog, Error>({
    queryKey: [...pizzaCatalogQueryKey, includeInactive ? "all" : "active"],
    queryFn: () =>
      apiRequest<PizzaCatalog>(
        `/pizza-builder/catalog${includeInactive ? "?includeInactive=true" : ""}`,
      ),
    enabled,
  });
}

function useCatalogMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation<TResult, Error, TInput>({
    mutationFn,
    // Refetch imediato de todas as variantes (ativa e completa): item
    // recém-salvo aparece na lista sem esperar o staleTime vencer.
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: pizzaCatalogQueryKey,
        refetchType: "all",
      });
    },
  });
}

export type PizzaSizeInput = { name: string; sortOrder?: number; active?: boolean };
export type PizzaFlavorInput = {
  name: string; description?: string; sortOrder?: number; active?: boolean;
  prices?: PizzaSizePrice[];
};
export type PizzaCrustInput = {
  name: string; sortOrder?: number; active?: boolean; prices?: PizzaSizePrice[];
};
export type PizzaExtraInput = {
  name: string; price: number; allowHalf?: boolean; sortOrder?: number; active?: boolean;
};
export type PizzaQuickNoteInput = { label: string; sortOrder?: number; active?: boolean };

const post = <T,>(path: string, body: unknown) =>
  apiRequest<T>(path, { method: "POST", body: JSON.stringify(body) });
const patch = <T,>(path: string, body: unknown) =>
  apiRequest<T>(path, { method: "PATCH", body: JSON.stringify(body) });

export function useSavePizzaSize() {
  return useCatalogMutation(({ id, ...input }: PizzaSizeInput & { id?: string }) =>
    id ? patch(`/pizza-builder/sizes/${id}`, input) : post("/pizza-builder/sizes", input),
  );
}
export function useSavePizzaFlavor() {
  return useCatalogMutation(({ id, ...input }: PizzaFlavorInput & { id?: string }) =>
    id ? patch(`/pizza-builder/flavors/${id}`, input) : post("/pizza-builder/flavors", input),
  );
}
export function useSavePizzaCrust() {
  return useCatalogMutation(({ id, ...input }: PizzaCrustInput & { id?: string }) =>
    id ? patch(`/pizza-builder/crusts/${id}`, input) : post("/pizza-builder/crusts", input),
  );
}
export function useSavePizzaExtra() {
  return useCatalogMutation(({ id, ...input }: PizzaExtraInput & { id?: string }) =>
    id ? patch(`/pizza-builder/extras/${id}`, input) : post("/pizza-builder/extras", input),
  );
}
export function useSavePizzaQuickNote() {
  return useCatalogMutation(({ id, ...input }: PizzaQuickNoteInput & { id?: string }) =>
    id
      ? patch(`/pizza-builder/quick-notes/${id}`, input)
      : post("/pizza-builder/quick-notes", input),
  );
}
export function useUpdateHalfPriceRule() {
  return useCatalogMutation((halfPriceRule: HalfPriceRule) =>
    patch("/pizza-builder/config", { halfPriceRule }),
  );
}
