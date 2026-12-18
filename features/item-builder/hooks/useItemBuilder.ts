import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api/client";
import type { ItemBuilderCatalog, OptionBuilderKind } from "@/types/item-builder";

/** Catálogo do montador generalizado: leitura do PDV e cadastro da gestão. */

export const itemBuilderCatalogQueryKey = ["item-builder", "catalog"] as const;

export function useItemBuilderCatalog(enabled: boolean, includeInactive = false) {
  return useQuery<ItemBuilderCatalog, Error>({
    queryKey: [...itemBuilderCatalogQueryKey, includeInactive ? "all" : "active"],
    queryFn: () =>
      apiRequest<ItemBuilderCatalog>(
        `/item-builder/catalog${includeInactive ? "?includeInactive=true" : ""}`,
      ),
    enabled,
  });
}

function useCatalogMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation<TResult, Error, TInput>({
    mutationFn,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: itemBuilderCatalogQueryKey,
        refetchType: "all",
      });
    },
  });
}

export type BuilderGroupInput = {
  kind: OptionBuilderKind;
  name: string;
  selectionType: "SINGLE" | "MULTI";
  minSelect?: number;
  maxSelect?: number;
  sortOrder?: number;
  active?: boolean;
};
export type BuilderOptionInput = {
  groupId: string;
  name: string;
  price: number;
  sortOrder?: number;
  active?: boolean;
};
export type BuilderQuickNoteInput = {
  kind: OptionBuilderKind;
  label: string;
  sortOrder?: number;
  active?: boolean;
};

const post = <T,>(path: string, body: unknown) =>
  apiRequest<T>(path, { method: "POST", body: JSON.stringify(body) });
const patch = <T,>(path: string, body: unknown) =>
  apiRequest<T>(path, { method: "PATCH", body: JSON.stringify(body) });

export function useApplyBuilderTemplate() {
  return useCatalogMutation((kind: OptionBuilderKind) =>
    post<ItemBuilderCatalog>(`/item-builder/templates/${kind}/apply`, {}),
  );
}
export function useSaveBuilderGroup() {
  return useCatalogMutation(({ id, ...input }: BuilderGroupInput & { id?: string }) =>
    id ? patch(`/item-builder/groups/${id}`, input) : post("/item-builder/groups", input),
  );
}
export function useSaveBuilderOption() {
  return useCatalogMutation(({ id, ...input }: Partial<BuilderOptionInput> & { id?: string }) =>
    id ? patch(`/item-builder/options/${id}`, input) : post("/item-builder/options", input),
  );
}
export function useSaveBuilderQuickNote() {
  return useCatalogMutation(({ id, ...input }: BuilderQuickNoteInput & { id?: string }) =>
    id
      ? patch(`/item-builder/quick-notes/${id}`, input)
      : post("/item-builder/quick-notes", input),
  );
}
