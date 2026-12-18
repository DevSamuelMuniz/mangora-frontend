"use client";

import { useFormatters } from "@/i18n/provider";

import { Minus, Pencil, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { useT } from "@/i18n/provider";


import type { Product } from "@/types/product";
import type { ItemCompositionInput, ItemCompositionSnapshot } from "@/types/item-builder";
import { itemCompositionLines } from "@/lib/item-builder";

/**
 * Linha do carrinho. Produto comum: chave = produto, preço do cadastro.
 * Item montado: chave própria por linha (duas pizzas coexistem), preço da
 * composição e snapshot legível; editar reabre o montador preenchido.
 */
export type CartItem = {
    key: string;
    product: Product;
    quantity: number;
    unitPrice: number;
    displayName?: string;
    composition?: ItemCompositionSnapshot;
    compositionInput?: ItemCompositionInput;
};

export type DiscountMode = "percent" | "amount";

type CartPanelProps = {
    cart: CartItem[];
    subtotal: number;
    discountValue: number;
    /** Percentual máximo permitido; null enquanto carrega (não pisca "máx. 100%"). */
    maxDiscount: number | null;
    total: number;
    discountMode: DiscountMode;
    discountInput: string;
    onDiscountMode: (mode: DiscountMode) => void;
    onQuantity: (key: string, delta: number) => void;
    onEdit?: (key: string) => void;
    onDiscount: (value: string) => void;
};

/**
 * Carrinho do terminal: itens + totais sobre a barra creme tipo "recibo".
 * Ocupa a altura que sobra na coluna (flex-1): a lista rola por dentro e
 * subtotal/desconto/total ficam sempre visíveis, mesmo com a grade de
 * mesas aberta acima — nunca espremido para fora da tela.
 */
export default function CartPanel({ cart, subtotal, discountValue, maxDiscount, total, discountMode, discountInput, onDiscountMode, onQuantity, onEdit, onDiscount }: CartPanelProps) {
  const { formatCurrency } = useFormatters();

    const t = useT();
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-cream text-ink shadow-2xl shadow-black/30">
            <div className="shrink-0 border-b-2 border-dashed border-ink/15 px-4 py-2.5">
                <h2 className="flex items-center gap-2 font-[family-name:var(--font-bricolage)] text-sm font-black uppercase tracking-wide">
                    <ShoppingCart className="size-4 text-orange" /> Carrinho
                </h2>
            </div>

            <div className="min-h-28 flex-1 space-y-1.5 overflow-y-auto px-3 py-2.5">
                {cart.length ? (
                    cart.map((item) => (
                        <div key={item.key} className="flex items-start gap-2 rounded-xl bg-white/70 px-2.5 py-2 shadow-sm">
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-bold text-ink">{item.displayName ?? item.product.name}</p>
                                {item.composition && (
                                    <ul className="mt-0.5 space-y-0.5">
                                        {itemCompositionLines(item.composition).map((line) => (
                                            <li key={line} className="truncate text-[11px] text-ink/60">{line}</li>
                                        ))}
                                    </ul>
                                )}
                                <p className="font-mono text-[10px] text-ink/50">{formatCurrency(item.unitPrice)} × {item.quantity} = {formatCurrency(item.unitPrice * item.quantity)}</p>
                            </div>
                            {item.composition && onEdit && (
                                <button type="button" onClick={() => onEdit(item.key)} aria-label={`Editar ${item.displayName ?? item.product.name}`} className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-ink/5 text-ink hover:bg-ink/10">
                                    <Pencil className="size-3.5" />
                                </button>
                            )}
                            <div className="flex items-center gap-1">
                                <button type="button" onClick={() => onQuantity(item.key, -1)} aria-label={`Diminuir ${item.displayName ?? item.product.name}`} className="flex size-7 items-center justify-center rounded-lg bg-ink/5 text-ink hover:bg-ink/10">
                                    <Minus className="size-3.5" />
                                </button>
                                <span className="w-7 text-center font-[family-name:var(--font-bricolage)] text-sm font-black">{item.quantity}</span>
                                <button type="button" onClick={() => onQuantity(item.key, 1)} aria-label={`Aumentar ${item.displayName ?? item.product.name}`} className="flex size-7 items-center justify-center rounded-lg bg-ink/5 text-ink hover:bg-ink/10">
                                    <Plus className="size-3.5" />
                                </button>
                            </div>
                            <button type="button" onClick={() => onQuantity(item.key, -999)} aria-label={`Remover ${item.displayName ?? item.product.name}`} className="flex size-7 items-center justify-center rounded-lg text-ink/40 hover:bg-red-500/10 hover:text-red-600">
                                <Trash2 className="size-3.5" />
                            </button>
                        </div>
                    ))
                ) : (
                    <p className="py-4 text-center font-mono text-xs text-ink/50">{t("pdv.cart.empty")}</p>
                )}
            </div>

            {/* Total em destaque — a assinatura do terminal */}
            <div className="shrink-0 border-t-2 border-dashed border-ink/15 bg-white/60 px-4 py-2.5">
                <div className="flex justify-between font-mono text-xs text-ink/70">
                    <span>{t("pdv.cart.subtotal")}</span><span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 font-mono text-xs text-ink/70">
                    <span>
                        Desconto
                        {discountValue > 0 && <span className="font-bold text-ink"> −{formatCurrency(discountValue)}</span>}
                        {maxDiscount !== null && maxDiscount < 100 && <span className="text-ink/40"> (máx. {maxDiscount}%)</span>}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="flex overflow-hidden rounded-lg border border-ink/15 bg-white" role="radiogroup" aria-label="Tipo de desconto">
                            {(["percent", "amount"] as DiscountMode[]).map((mode) => (
                                <button
                                    key={mode}
                                    type="button"
                                    role="radio"
                                    aria-checked={discountMode === mode}
                                    onClick={() => onDiscountMode(mode)}
                                    className={`h-8 px-2.5 font-mono text-xs font-black transition ${discountMode === mode ? "bg-orange text-white" : "text-ink/60 hover:bg-ink/5"}`}
                                >
                                    {mode === "percent" ? "%" : "R$"}
                                </button>
                            ))}
                        </span>
                        <input
                            type="text"
                            inputMode="decimal"
                            value={discountInput}
                            onChange={(event) => onDiscount(event.target.value.replace(/[^\d,.]/g, "").slice(0, 8))}
                            onFocus={(event) => event.target.select()}
                            placeholder="0"
                            aria-label={discountMode === "percent" ? "Desconto em percentual" : "Desconto em reais"}
                            className="h-8 w-20 rounded-lg border border-ink/15 bg-white px-2 text-right font-mono text-sm font-bold text-ink outline-none focus:border-orange"
                        />
                    </span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2 border-t-2 border-ink/15 pt-2">
                    <span className="font-[family-name:var(--font-bricolage)] text-sm font-black uppercase tracking-wide text-ink/80">{t("pdv.cart.total")}</span>
                    <strong className="font-[family-name:var(--font-bricolage)] text-4xl font-black leading-none tracking-tight text-orange">
                        {formatCurrency(total)}
                    </strong>
                </div>
            </div>
        </div>
    );
}
