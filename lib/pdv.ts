import type { Product } from "@/types/product";

/**
 * Regras puras do PDV (testáveis sem tela): o que pode ser vendido no caixa,
 * busca ao vivo ordenada e código exato que adiciona direto.
 */

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

/**
 * Vendável no PDV: `sellableInPos` ausente = true (contrato defensivo).
 * Categoria chamada exatamente "Insumos" nunca aparece na grade do caixa,
 * mesmo se a flag ainda não tiver sido migrada no backend.
 */
export function isSellableInPos(product: Pick<Product, "sellableInPos" | "category">): boolean {
  if (product.sellableInPos === false) return false;
  return normalizeText(product.category ?? "") !== "insumos";
}

export function sellableProducts<T extends Pick<Product, "sellableInPos" | "category">>(products: T[]): T[] {
  return products.filter(isSellableInPos);
}

/** Categorias da grade: só as que têm produto vendável (Insumos some). */
export function posCategories(products: Product[]): string[] {
  return [...new Set(sellableProducts(products).map((product) => product.category))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

function salesCount(product: Product): number {
  return typeof product.salesCount === "number" && Number.isFinite(product.salesCount) ? product.salesCount : 0;
}

/** Mais vendidos, só quando o dado existe na API. Sem dado, seção não aparece. */
export function topSellers(products: Product[], limit = 8): Product[] {
  return sellableProducts(products)
    .filter((product) => product.active && salesCount(product) > 0)
    .sort((a, b) => salesCount(b) - salesCount(a) || a.name.localeCompare(b.name, "pt-BR"))
    .slice(0, limit);
}

/**
 * Busca ao vivo por nome/código/SKU, sem Enter. Ordenação: quem casa no
 * começo do nome primeiro, depois mais vendido, depois alfabético.
 */
export function searchPosProducts(products: Product[], term: string, category: string, allLabel: string): Product[] {
  const query = normalizeText(term);
  return sellableProducts(products)
    .filter((product) => product.active && (!product.trackStock || product.stock - product.reservedStock > 0))
    .filter((product) => category === allLabel || product.category === category)
    .filter(
      (product) =>
        !query ||
        normalizeText(`${product.name} ${product.sku ?? ""} ${product.barcode ?? ""}`).includes(query),
    )
    .sort((a, b) => {
      if (query) {
        const aStarts = normalizeText(a.name).startsWith(query) ? 0 : 1;
        const bStarts = normalizeText(b.name).startsWith(query) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
      }
      return salesCount(b) - salesCount(a) || a.name.localeCompare(b.name, "pt-BR");
    })
    .slice(0, 60);
}

/** Código exato (barras ou SKU) de produto vendável: adiciona direto. */
export function findExactCode(products: Product[], value: string): Product | undefined {
  const code = value.trim();
  if (!code) return undefined;
  return sellableProducts(products).find(
    (product) => product.active && (product.barcode === code || (product.sku && product.sku.toUpperCase() === code.toUpperCase())),
  );
}
