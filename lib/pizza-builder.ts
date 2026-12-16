import type { Product } from "@/types/product";
import type {
  HalfPriceRule,
  PizzaCatalog,
  PizzaCompositionInput,
  PizzaCompositionSnapshot,
  PizzaExtraScope,
} from "@/types/pizza-builder";

/**
 * Regras puras do montador no PDV. O preço exibido espelha a regra do
 * servidor (centavos, meio a meio pelo maior valor ou média, borda por
 * tamanho, adicional por metade cobra metade, observação sem preço) — quem
 * congela o preço final é sempre o backend, a partir do catálogo da loja.
 */

export function isPizzaBuilderProduct(
  product: Pick<Product, "builderKind">,
  segment: string,
  modules: Set<string>,
): boolean {
  return product.builderKind === "PIZZA" && segment === "RESTAURANT" && modules.has("pizzaBuilder");
}

const cents = (value: number) => Math.round(value * 100);

export type PizzaSelection = {
  sizeId: string;
  /** 1 sabor = inteira; 2 = meio a meio. */
  flavorIds: string[];
  crustId: string | null;
  extras: { extraId: string; scope: PizzaExtraScope }[];
  quickNoteIds: string[];
  note: string;
  quantity: number;
};

export function emptyPizzaSelection(catalog: PizzaCatalog): PizzaSelection {
  return {
    sizeId: catalog.sizes[0]?.id ?? "",
    flavorIds: [],
    crustId: null,
    extras: [],
    quickNoteIds: [],
    note: "",
    quantity: 1,
  };
}

export function selectionFromInput(
  input: PizzaCompositionInput,
  quantity: number,
): PizzaSelection {
  return {
    sizeId: input.sizeId,
    flavorIds: [...input.flavorIds],
    crustId: input.crustId ?? null,
    extras: (input.extras ?? []).map((extra) => ({ ...extra })),
    quickNoteIds: [...(input.quickNoteIds ?? [])],
    note: input.note ?? "",
    quantity,
  };
}

export function selectionToInput(selection: PizzaSelection): PizzaCompositionInput {
  return {
    sizeId: selection.sizeId,
    flavorIds: selection.flavorIds,
    ...(selection.crustId ? { crustId: selection.crustId } : {}),
    ...(selection.extras.length ? { extras: selection.extras } : {}),
    ...(selection.quickNoteIds.length ? { quickNoteIds: selection.quickNoteIds } : {}),
    ...(selection.note.trim() ? { note: selection.note.trim() } : {}),
  };
}

function priceForSize(
  prices: { sizeId: string; price: number }[],
  sizeId: string,
): number | null {
  const found = prices.find((price) => price.sizeId === sizeId);
  return found ? cents(found.price) : null;
}

/** Sabores vendáveis no tamanho (têm preço nele). */
export function flavorsForSize(catalog: PizzaCatalog, sizeId: string) {
  return catalog.flavors.filter(
    (flavor) => flavor.active && priceForSize(flavor.prices, sizeId) !== null,
  );
}

export function crustsForSize(catalog: PizzaCatalog, sizeId: string) {
  return catalog.crusts.filter(
    (crust) => crust.active && priceForSize(crust.prices, sizeId) !== null,
  );
}

export type PizzaPricePreview = {
  basePrice: number;
  crustPrice: number;
  extrasTotal: number;
  unitPrice: number;
};

/** Preço unitário da seleção, ou null se ainda falta tamanho/sabor válido. */
export function previewPizzaPrice(
  catalog: PizzaCatalog,
  selection: PizzaSelection,
): PizzaPricePreview | null {
  if (!selection.sizeId || selection.flavorIds.length < 1 || selection.flavorIds.length > 2) {
    return null;
  }
  const flavorCents: number[] = [];
  for (const flavorId of selection.flavorIds) {
    const flavor = catalog.flavors.find((item) => item.id === flavorId && item.active);
    const price = flavor ? priceForSize(flavor.prices, selection.sizeId) : null;
    if (price === null) return null;
    flavorCents.push(price);
  }
  const rule: HalfPriceRule = catalog.halfPriceRule;
  const baseCents =
    flavorCents.length === 1
      ? flavorCents[0]
      : rule === "AVERAGE"
        ? Math.round((flavorCents[0] + flavorCents[1]) / 2)
        : Math.max(flavorCents[0], flavorCents[1]);

  let crustCents = 0;
  if (selection.crustId) {
    const crust = catalog.crusts.find((item) => item.id === selection.crustId && item.active);
    const price = crust ? priceForSize(crust.prices, selection.sizeId) : null;
    if (price === null) return null;
    crustCents = price;
  }

  let extrasCents = 0;
  for (const selected of selection.extras) {
    const extra = catalog.extras.find((item) => item.id === selected.extraId && item.active);
    if (!extra) return null;
    if (selected.scope !== "WHOLE" && !extra.allowHalf) return null;
    extrasCents += selected.scope === "WHOLE" ? cents(extra.price) : Math.round(cents(extra.price) / 2);
  }

  return {
    basePrice: baseCents / 100,
    crustPrice: crustCents / 100,
    extrasTotal: extrasCents / 100,
    unitPrice: (baseCents + crustCents + extrasCents) / 100,
  };
}

const scopeLabel: Record<PizzaExtraScope, string> = {
  WHOLE: "pizza inteira",
  FIRST_HALF: "1ª metade",
  SECOND_HALF: "2ª metade",
};

/** Linhas legíveis da composição para carrinho, notinha e detalhe da venda. */
export function compositionLines(snapshot: PizzaCompositionSnapshot): string[] {
  const lines: string[] = [];
  lines.push(
    snapshot.flavors.length === 1
      ? `${snapshot.flavors[0].name} · tamanho ${snapshot.size.name}`
      : `1/2 ${snapshot.flavors[0].name}, 1/2 ${snapshot.flavors[1].name} · tamanho ${snapshot.size.name}`,
  );
  if (snapshot.crust) lines.push(`Borda ${snapshot.crust.name}`);
  for (const extra of snapshot.extras) {
    lines.push(
      snapshot.flavors.length === 2
        ? `+ ${extra.name} (${scopeLabel[extra.scope]})`
        : `+ ${extra.name}`,
    );
  }
  for (const note of snapshot.quickNotes) lines.push(note);
  if (snapshot.note) lines.push(snapshot.note);
  return lines;
}

/** Snapshot local para exibir no carrinho antes do servidor congelar o dele. */
export function localSnapshot(
  catalog: PizzaCatalog,
  selection: PizzaSelection,
): PizzaCompositionSnapshot | null {
  const preview = previewPizzaPrice(catalog, selection);
  const size = catalog.sizes.find((item) => item.id === selection.sizeId);
  if (!preview || !size) return null;
  const flavors = selection.flavorIds.map((flavorId) => {
    const flavor = catalog.flavors.find((item) => item.id === flavorId);
    return {
      id: flavorId,
      name: flavor?.name ?? "",
      portion: (selection.flavorIds.length === 1 ? "WHOLE" : "HALF") as "WHOLE" | "HALF",
      price: (priceForSize(flavor?.prices ?? [], selection.sizeId) ?? 0) / 100,
    };
  });
  const crust = selection.crustId
    ? catalog.crusts.find((item) => item.id === selection.crustId)
    : null;
  return {
    kind: "PIZZA",
    version: 1,
    size: { id: size.id, name: size.name },
    flavors,
    crust: crust
      ? {
          id: crust.id,
          name: crust.name,
          price: (priceForSize(crust.prices, selection.sizeId) ?? 0) / 100,
        }
      : null,
    extras: selection.extras.map((selected) => {
      const extra = catalog.extras.find((item) => item.id === selected.extraId);
      const price = extra?.price ?? 0;
      return {
        id: selected.extraId,
        name: extra?.name ?? "",
        scope: selected.scope,
        price,
        chargedPrice: selected.scope === "WHOLE" ? price : Math.round(cents(price) / 2) / 100,
      };
    }),
    quickNotes: selection.quickNoteIds
      .map((id) => catalog.quickNotes.find((note) => note.id === id)?.label ?? "")
      .filter(Boolean),
    note: selection.note.trim() || null,
    pricing: {
      halfPriceRule: catalog.halfPriceRule,
      basePrice: preview.basePrice,
      crustPrice: preview.crustPrice,
      extrasTotal: preview.extrasTotal,
      unitPrice: preview.unitPrice,
    },
  };
}

export function pizzaDisplayName(snapshot: PizzaCompositionSnapshot): string {
  return snapshot.flavors.length === 1
    ? `Pizza ${snapshot.size.name} — ${snapshot.flavors[0].name}`
    : `Pizza ${snapshot.size.name} — 1/2 ${snapshot.flavors[0].name}, 1/2 ${snapshot.flavors[1].name}`;
}
