export type Product = {
  id: string;
  companyId: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  categoryId: string;
  categoryRef?: { id: string; name: string };
  itemType: "PRODUCT" | "SERVICE";
  description: string | null;
  price: number;
  stock: number;
  reservedStock: number;
  minimumStock: number;
  durationMinutes: number | null;
  trackStock: boolean;
  active: boolean;
  /** Ausente = vendável (contrato defensivo com o backend). */
  sellableInPos?: boolean;
  /** Tipo do montador no PDV (só restaurante); null/ausente = comum. */
  builderKind?: "PIZZA" | "BURGER" | "SUSHI" | "LUNCH" | "GENERIC" | null;
  /** Quando a API entregar: base da seção Mais vendidos do PDV. */
  salesCount?: number;
  imageUrl: string | null;
  unitCost?: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ProductInput = {
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  categoryId?: string;
  description: string | null;
  price: number;
  stock?: number;
  minimumStock: number;
  trackStock: boolean;
  active: boolean;
  sellableInPos?: boolean;
  builderKind?: "PIZZA" | "BURGER" | "SUSHI" | "LUNCH" | "GENERIC" | null;
  imageUrl: string | null;
  unitCost?: number;
};

export type ProductCost = {
  costMethod?: "AVERAGE" | "FIFO";
  unitCost?: number | null;
  marginPercent?: number | null;
};
