import type {
  PizzaCompositionInput,
  PizzaCompositionSnapshot,
} from "@/types/pizza-builder";

/**
 * Montador generalizado — contrato com a API. PIZZA mantém catálogo e
 * snapshot próprios; BURGER/SUSHI/LUNCH/GENERIC usam grupos de opções
 * configuráveis com acréscimo sobre o preço base do produto.
 */
export type BuilderKind = "PIZZA" | "BURGER" | "SUSHI" | "LUNCH" | "GENERIC";
export type OptionBuilderKind = Exclude<BuilderKind, "PIZZA">;

export type BuilderOption = {
  id: string;
  groupId: string;
  name: string;
  /** Acréscimo sobre o preço base (0 = incluso). */
  price: number;
  sortOrder: number;
  active: boolean;
};

export type BuilderOptionGroup = {
  id: string;
  kind: OptionBuilderKind;
  name: string;
  selectionType: "SINGLE" | "MULTI";
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  active: boolean;
  options: BuilderOption[];
};

export type BuilderQuickNote = {
  id: string;
  kind: OptionBuilderKind;
  label: string;
  sortOrder: number;
  active: boolean;
};

export type OptionBuilderCatalog = {
  groups: BuilderOptionGroup[];
  quickNotes: BuilderQuickNote[];
};

export type ItemBuilderCatalog = {
  kinds: Record<OptionBuilderKind, OptionBuilderCatalog>;
};

/** O que o PDV envia para item por opções: só escolhas, preço é do servidor. */
export type OptionCompositionInput = {
  kind: OptionBuilderKind;
  selections: { groupId: string; optionIds: string[] }[];
  quickNoteIds?: string[];
  note?: string;
};

export type ItemCompositionInput = PizzaCompositionInput | OptionCompositionInput;

export type OptionCompositionSnapshot = {
  kind: OptionBuilderKind;
  version: 1;
  groups: {
    id: string;
    name: string;
    options: { id: string; name: string; price: number }[];
  }[];
  quickNotes: string[];
  note: string | null;
  pricing: { basePrice: number; optionsTotal: number; unitPrice: number };
};

export type ItemCompositionSnapshot =
  | PizzaCompositionSnapshot
  | OptionCompositionSnapshot;
