"use client";

import { useFormatters } from "@/i18n/provider";

import { Barcode, Flame, LoaderCircle, Minus, Plus } from "lucide-react";
import { useT } from "@/i18n/provider";

import type { Product } from "@/types/product";
import { BUILDER_KIND_META } from "@/lib/item-builder";

type ProductGridProps = {
    products: Product[];
    /** Mais vendidos (só quando a API entrega o dado); seção some sem dado. */
    favorites?: Product[];
    loading: boolean;
    cartCounts: Record<string, number>;
    /** Produtos que abrem o montador (qualquer tipo) em vez de entrar direto. */
    builderProductIds?: Set<string>;
    onAdd: (product: Product) => void;
    onChangeQuantity: (productId: string, delta: number) => void;
};

/**
 * Grade do terminal em colunas, cartões compactos de toque rápido:
 * nome, preço e estoque. Um toque adiciona; no carrinho vira +/−.
 */
export default function ProductGrid({ products, favorites = [], loading, cartCounts, builderProductIds, onAdd, onChangeQuantity }: ProductGridProps) {
    const { formatCurrency } = useFormatters();
    const t = useT();

    if (loading) {
        return (
            <div className="flex min-h-64 items-center justify-center text-pdv-fg/60">
                <LoaderCircle className="mr-2 size-5 animate-spin text-orange-400" /> Carregando produtos...
            </div>
        );
    }

    if (!products.length && !favorites.length) {
        return (
            <div className="flex min-h-64 flex-col items-center justify-center text-pdv-fg/50">
                <Barcode className="mb-3 size-9 text-pdv-fg/30" />
                <p className="font-[family-name:var(--font-bricolage)] text-base font-black text-pdv-fg/80">{t("pdv.grid.empty")}</p>
                <p className="mt-1 text-xs">{t("pdv.grid.hint")}</p>
            </div>
        );
    }

    const card = (product: Product) => {
        const available = product.stock - product.reservedStock;
        const inCart = cartCounts[product.id] ?? 0;
        const isBuilder = builderProductIds?.has(product.id) ?? false;
        return (
            <div
                key={product.id}
                className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-pdv-panel transition ${
                    inCart > 0 ? "border-pdv-gold/70" : "border-pdv-line hover:border-pdv-gold/50"
                }`}
            >
                <button
                    type="button"
                    onClick={() => onAdd(product)}
                    aria-label={isBuilder ? `Montar ${product.name}` : `Adicionar ${product.name}`}
                    className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pdv-gold"
                >
                    {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.imageUrl} alt={product.name} className="h-20 w-full object-cover sm:h-24" />
                    ) : (
                        <div className="flex h-20 w-full items-center justify-center bg-gradient-to-br from-pdv-field to-pdv-bg sm:h-24">
                            <Barcode className="size-7 text-pdv-fg/20" />
                        </div>
                    )}
                    <span className="flex flex-1 flex-col gap-1 p-3">
                        <span className="line-clamp-2 min-h-10 font-[family-name:var(--font-bricolage)] text-sm font-bold leading-5 text-pdv-fg">{product.name}</span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-pdv-fg/40">{product.sku ?? "—"}</span>
                        <span className="mt-auto flex flex-wrap items-end justify-between gap-1.5 pt-1">
                            <strong className="font-[family-name:var(--font-bricolage)] text-2xl font-black leading-none text-pdv-gold">
                                {isBuilder && product.builderKind === "PIZZA" ? "Montar" : isBuilder ? `a partir de ${formatCurrency(product.price)}` : formatCurrency(product.price)}
                            </strong>
                            <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${product.trackStock && available <= product.minimumStock ? "bg-pdv-warn/15 text-pdv-warn" : "bg-pdv-line text-pdv-fg/50"}`}>
                                {product.trackStock ? t("pdv.grid.available", { count: available }) : t("pdv.grid.service")}
                            </span>
                        </span>
                    </span>
                </button>

                {isBuilder ? (
                    <button
                        type="button"
                        onClick={() => onAdd(product)}
                        className="flex h-11 items-center justify-center gap-1.5 bg-orange text-xs font-black text-white transition hover:brightness-110"
                    >
                        <Plus className="size-4" /> Montar{product.builderKind ? ` ${BUILDER_KIND_META[product.builderKind].short.toLocaleLowerCase("pt-BR")}` : ""}{inCart > 0 ? ` (${inCart} no carrinho)` : ""}
                    </button>
                ) : inCart > 0 ? (
                    <div className="flex items-center justify-between gap-2 bg-pdv-field px-3 py-2">
                        <button type="button" onClick={() => onChangeQuantity(product.id, -1)} aria-label={`Diminuir ${product.name}`} className="flex size-10 items-center justify-center rounded-lg bg-pdv-line text-pdv-fg transition hover:brightness-125">
                            <Minus className="size-4" />
                        </button>
                        <span className="font-mono text-xs font-bold text-pdv-gold">{inCart} no carrinho</span>
                        <button type="button" onClick={() => onChangeQuantity(product.id, 1)} aria-label={`Aumentar ${product.name}`} className="flex size-10 items-center justify-center rounded-lg bg-pdv-gold text-ink transition hover:brightness-110">
                            <Plus className="size-4" />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => onAdd(product)}
                        className="flex h-11 items-center justify-center gap-1.5 bg-orange text-xs font-black text-white transition hover:brightness-110"
                    >
                        <Plus className="size-4" /> Adicionar
                    </button>
                )}
            </div>
        );
    };

    return (
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            {favorites.length > 0 && (
                <section aria-label="Mais vendidos" className="mb-4">
                    <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-gold">
                        <Flame className="size-3.5" /> Mais vendidos
                    </p>
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{favorites.map(card)}</div>
                </section>
            )}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{products.map(card)}</div>
        </div>
    );
}
