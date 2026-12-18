import type { Product } from "@/types/product";
import type {
  BuilderKind,
  ItemCompositionSnapshot,
  OptionBuilderCatalog,
  OptionBuilderKind,
  OptionCompositionInput,
  OptionCompositionSnapshot,
} from "@/types/item-builder";
import { compositionLines as pizzaCompositionLines } from "@/lib/pizza-builder";

/**
 * Regras puras do montador generalizado no PDV/cardápio. Pizza segue em
 * lib/pizza-builder (meio a meio/borda); os demais tipos são grupos de
 * opções: preço exibido = base do produto + acréscimos, espelhando o
 * servidor, que congela o snapshot na venda/pedido.
 */

export const BUILDER_KINDS: BuilderKind[] = ["PIZZA", "BURGER", "SUSHI", "LUNCH", "GENERIC"];
export const OPTION_BUILDER_KINDS: OptionBuilderKind[] = ["BURGER", "SUSHI", "LUNCH", "GENERIC"];

export const BUILDER_KIND_META: Record<
  BuilderKind,
  { label: string; short: string; hint: string; example: string }
> = {
  PIZZA: {
    label: "Pizza",
    short: "Pizza",
    hint: "Tamanhos, sabores inteira/meio a meio, borda e adicionais.",
    example: "Ex.: Pizza G meio a meio com borda",
  },
  BURGER: {
    label: "Hambúrguer",
    short: "Hambúrguer",
    hint: "Pão, ponto da carne, adicionais e molhos.",
    example: "Ex.: Smash no brioche, ao ponto, com bacon",
  },
  SUSHI: {
    label: "Sushi",
    short: "Sushi",
    hint: "Formato/peças, combos, molhos e adicionais.",
    example: "Ex.: Combo 20 peças com tarê",
  },
  LUNCH: {
    label: "Almoço / marmita",
    short: "Almoço",
    hint: "Tamanho, proteína e acompanhamentos.",
    example: "Ex.: Marmita grande de frango com fritas",
  },
  GENERIC: {
    label: "Genérico",
    short: "Genérico",
    hint: "Grupos e opções livres, do seu jeito, com preço por opção.",
    example: "Ex.: Açaí com complementos, tapioca, pastel",
  },
};

export function isOptionBuilderKind(
  kind: string | null | undefined,
): kind is OptionBuilderKind {
  return OPTION_BUILDER_KINDS.includes(kind as OptionBuilderKind);
}

/** Produto montável no PDV: tipo definido, restaurante e módulo ligado. */
export function builderKindOf(
  product: Pick<Product, "builderKind">,
  segment: string,
  modules: Set<string>,
): BuilderKind | null {
  if (!product.builderKind || segment !== "RESTAURANT" || !modules.has("pizzaBuilder")) {
    return null;
  }
  return BUILDER_KINDS.includes(product.builderKind) ? product.builderKind : null;
}

const cents = (value: number) => Math.round(value * 100);

export type OptionSelection = {
  /** groupId -> optionIds escolhidas */
  selections: Record<string, string[]>;
  quickNoteIds: string[];
  note: string;
  quantity: number;
};

export function emptyOptionSelection(): OptionSelection {
  return { selections: {}, quickNoteIds: [], note: "", quantity: 1 };
}

export function optionSelectionFromInput(
  input: OptionCompositionInput,
  quantity: number,
): OptionSelection {
  return {
    selections: Object.fromEntries(
      input.selections.map((selection) => [selection.groupId, [...selection.optionIds]]),
    ),
    quickNoteIds: [...(input.quickNoteIds ?? [])],
    note: input.note ?? "",
    quantity,
  };
}

export function optionSelectionToInput(
  kind: OptionBuilderKind,
  selection: OptionSelection,
): OptionCompositionInput {
  return {
    kind,
    selections: Object.entries(selection.selections)
      .filter(([, optionIds]) => optionIds.length > 0)
      .map(([groupId, optionIds]) => ({ groupId, optionIds })),
    ...(selection.quickNoteIds.length ? { quickNoteIds: selection.quickNoteIds } : {}),
    ...(selection.note.trim() ? { note: selection.note.trim() } : {}),
  };
}

/** Grupos ainda incompletos (mínimo não atingido) — trava o confirmar. */
export function missingGroups(catalog: OptionBuilderCatalog, selection: OptionSelection) {
  return catalog.groups.filter(
    (group) => group.active && (selection.selections[group.id]?.length ?? 0) < group.minSelect,
  );
}

export type OptionPricePreview = { basePrice: number; optionsTotal: number; unitPrice: number };

export function previewOptionPrice(
  catalog: OptionBuilderCatalog,
  basePrice: number,
  selection: OptionSelection,
): OptionPricePreview | null {
  if (missingGroups(catalog, selection).length) return null;
  let optionsCents = 0;
  for (const group of catalog.groups) {
    const optionIds = selection.selections[group.id] ?? [];
    const maxSelect = group.selectionType === "SINGLE" ? 1 : group.maxSelect;
    if (optionIds.length > maxSelect) return null;
    for (const optionId of optionIds) {
      const option = group.options.find((item) => item.id === optionId && item.active);
      if (!option) return null;
      optionsCents += cents(option.price);
    }
  }
  const baseCents = cents(basePrice);
  return {
    basePrice: baseCents / 100,
    optionsTotal: optionsCents / 100,
    unitPrice: (baseCents + optionsCents) / 100,
  };
}

/** Snapshot local para o carrinho antes de o servidor congelar o dele. */
export function localOptionSnapshot(
  kind: OptionBuilderKind,
  catalog: OptionBuilderCatalog,
  basePrice: number,
  selection: OptionSelection,
): OptionCompositionSnapshot | null {
  const preview = previewOptionPrice(catalog, basePrice, selection);
  if (!preview) return null;
  return {
    kind,
    version: 1,
    groups: catalog.groups
      .filter((group) => (selection.selections[group.id]?.length ?? 0) > 0)
      .map((group) => ({
        id: group.id,
        name: group.name,
        options: (selection.selections[group.id] ?? []).map((optionId) => {
          const option = group.options.find((item) => item.id === optionId);
          return { id: optionId, name: option?.name ?? "", price: option?.price ?? 0 };
        }),
      })),
    quickNotes: selection.quickNoteIds
      .map((id) => catalog.quickNotes.find((note) => note.id === id)?.label ?? "")
      .filter(Boolean),
    note: selection.note.trim() || null,
    pricing: preview,
  };
}

export function optionDisplayName(productName: string, snapshot: OptionCompositionSnapshot): string {
  const summary = snapshot.groups
    .flatMap((group) => group.options.map((option) => option.name))
    .join(", ");
  return summary ? `${productName} — ${summary}` : productName;
}

/** Linhas legíveis de qualquer composição (pizza ou opções). */
export function itemCompositionLines(snapshot: ItemCompositionSnapshot): string[] {
  if (snapshot.kind === "PIZZA") return pizzaCompositionLines(snapshot);
  const lines = snapshot.groups.map(
    (group) => `${group.name}: ${group.options.map((option) => option.name).join(", ")}`,
  );
  for (const note of snapshot.quickNotes) lines.push(note);
  if (snapshot.note) lines.push(snapshot.note);
  return lines;
}
