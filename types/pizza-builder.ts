/** Montador de pizza (item composto genérico) — contrato com a API. */

export type HalfPriceRule = "MAX" | "AVERAGE";
export type PizzaExtraScope = "WHOLE" | "FIRST_HALF" | "SECOND_HALF";

export type PizzaSize = { id: string; name: string; sortOrder: number; active: boolean };
export type PizzaSizePrice = { sizeId: string; price: number };
export type PizzaFlavor = {
  id: string; name: string; description: string | null;
  sortOrder: number; active: boolean; prices: PizzaSizePrice[];
};
export type PizzaCrust = {
  id: string; name: string; sortOrder: number; active: boolean; prices: PizzaSizePrice[];
};
export type PizzaExtra = {
  id: string; name: string; price: number; allowHalf: boolean;
  sortOrder: number; active: boolean;
};
export type PizzaQuickNote = { id: string; label: string; sortOrder: number; active: boolean };

export type PizzaCatalog = {
  halfPriceRule: HalfPriceRule;
  sizes: PizzaSize[];
  flavors: PizzaFlavor[];
  crusts: PizzaCrust[];
  extras: PizzaExtra[];
  quickNotes: PizzaQuickNote[];
};

/** O que o PDV envia: só escolhas. Preço é calculado e congelado no servidor. */
export type PizzaCompositionInput = {
  kind?: "PIZZA";
  sizeId: string;
  flavorIds: string[];
  crustId?: string;
  extras?: { extraId: string; scope: PizzaExtraScope }[];
  quickNoteIds?: string[];
  note?: string;
};

/** Snapshot gravado no item de venda/pedido (preço congelado no lançamento). */
export type PizzaCompositionSnapshot = {
  kind: "PIZZA";
  version: 1;
  size: { id: string; name: string };
  flavors: { id: string; name: string; portion: "WHOLE" | "HALF"; price: number }[];
  crust: { id: string; name: string; price: number } | null;
  extras: {
    id: string; name: string; scope: PizzaExtraScope; price: number; chargedPrice: number;
  }[];
  quickNotes: string[];
  note: string | null;
  pricing: {
    halfPriceRule: HalfPriceRule;
    basePrice: number;
    crustPrice: number;
    extrasTotal: number;
    unitPrice: number;
  };
};
