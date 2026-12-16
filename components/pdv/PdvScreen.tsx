"use client";

import { updateBillingAccess } from "@/lib/billing/access";

import { useFormatters } from "@/i18n/provider";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/i18n/provider";
import { ArrowLeft, Eraser, X } from "lucide-react";

import { useCreateSale, usePosOptions } from "@/features/sales/hooks/useSales";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { useToast } from "@/components/ui/toast";
import { parseCurrency } from "@/lib/format";
import { findExactCode, posCategories, searchPosProducts, topSellers } from "@/lib/pdv";
import { track } from "@/lib/analytics";
import { addDaysToBrazilDateKey, brazilDateTimeToIso } from "@/lib/timezone";
import type { PaymentMethod, Sale } from "@/types/sale";
import type { Customer } from "@/types/customer";
import type { AuthSession } from "@/lib/auth/types";

import PdvHeader, { type PdvTheme } from "./PdvHeader";
import ScanBar from "./ScanBar";
import ProductGrid from "./ProductGrid";
import CartPanel, { type CartItem, type DiscountMode } from "./CartPanel";
import CustomerPicker from "./CustomerPicker";
import PaymentStep from "./PaymentPanel";
import DoneStep from "./DoneStep";
import SalePreview from "./SalePreview";
import NewCustomerModal from "./NewCustomerModal";
import PizzaBuilderModal from "./PizzaBuilderModal";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import {
    emptyPizzaSelection,
    isPizzaBuilderProduct,
    localSnapshot,
    pizzaDisplayName,
    selectionFromInput,
    selectionToInput,
    type PizzaSelection,
} from "@/lib/pizza-builder";
import { usePizzaCatalog } from "@/features/pizza-builder/hooks/usePizzaBuilder";
import type { Product } from "@/types/product";

/**
 * Terminal de vendas em duas telas: montar o pedido (cliente no início,
 * busca ao vivo, grade de vendáveis) e fechar (resumo editável + pagamento
 * em botões, uma confirmação só). Erro se corrige sem perder o pedido:
 * Voltar, Cancelar e Limpar existem em todas as etapas.
 */
type Step = "items" | "checkout" | "done";
type PaymentPart = { method: PaymentMethod; amount: string };
const DEFERRED: PaymentMethod[] = ["CHECK", "STORE_CREDIT"];

export default function PdvScreen({ session }: { session: AuthSession }) {
    const { formatCurrency } = useFormatters();
    const t = useT();
    const allLabel = t("pdv.review.all");
    const { data: options, isLoading: loadingOptions } = usePosOptions();
    const createSale = useCreateSale();
    const toast = useToast();
    const { data: company } = useCompanySettings();
    // Montador só no preset restaurante com o módulo ligado; mercado e os
    // demais segmentos nem buscam o catálogo nem veem a tela.
    // Segmento/módulos vêm das configurações atuais da loja; a sessão pode
    // estar velha após conversão de segmento e esconder o montador.
    const segment = normalizeSegment(company?.presetSegment ?? company?.segment ?? session.company.presetSegment ?? session.company.segment);
    const modules = useMemo(
        () => resolveModules(segment, company?.modules ?? session.company.modules),
        [segment, company?.modules, session.company.modules],
    );
    const pizzaBuilderEnabled = segment === "RESTAURANT" && modules.has("pizzaBuilder");
    const { data: pizzaCatalog } = usePizzaCatalog(pizzaBuilderEnabled);
    const [builder, setBuilder] = useState<{
        product: Product;
        initial: PizzaSelection;
        editKey?: string;
    } | null>(null);

    const products = useMemo(() => options?.products ?? [], [options]);
    const customers = useMemo(() => options?.customers ?? [], [options]);

    const [step, setStep] = useState<Step>("items");
    const [theme, setTheme] = useState<PdvTheme>(() => {
        try {
            const saved = typeof window !== "undefined" ? window.localStorage.getItem("pdv-theme") : null;
            return saved === "dark" || saved === "verde" || saved === "light" ? saved : "dark";
        } catch {
            return "dark";
        }
    });
    const changeTheme = useCallback((next: PdvTheme) => {
        setTheme(next);
        try {
            window.localStorage.setItem("pdv-theme", next);
        } catch {
            // armazenamento indisponível: tema vale só para esta sessão
        }
    }, []);
    const [cart, setCart] = useState<CartItem[]>([]);
    // Um campo só: digitar busca ao vivo; código exato adiciona direto.
    const [scanInput, setScanInput] = useState("");
    const [category, setCategory] = useState<string>(t("pdv.review.all"));
    const [customerId, setCustomerId] = useState("");
    const [parts, setParts] = useState<PaymentPart[]>([{ method: company?.defaultPayment ?? "PIX", amount: "" }]);
    const [dueDate, setDueDate] = useState(() => addDaysToBrazilDateKey(1));
    const [discountMode, setDiscountMode] = useState<DiscountMode>("percent");
    const [discountInput, setDiscountInput] = useState("");
    const [customerDocument, setCustomerDocument] = useState("");
    const [receivedAmount, setReceivedAmount] = useState("");
    const [newCustomerOpen, setNewCustomerOpen] = useState(false);
    const [quickCustomers, setQuickCustomers] = useState<Customer[]>([]);
    const [saleResult, setSaleResult] = useState<Sale | null>(null);
    const scanRef = useRef<HTMLInputElement>(null);

    const keepScanFocus = useCallback(() => {
        scanRef.current?.focus();
    }, []);

    useEffect(() => {
        updateBillingAccess({ blocked: session.company.accessBlocked, blockAt: session.company.enforcement?.blockAt });
    }, [session.company.accessBlocked, session.company.enforcement?.blockAt]);

    useEffect(() => {
        if (step === "items") keepScanFocus();
    }, [step, keepScanFocus]);

    // Atalhos do terminal. Nunca interceptam digitação em campo de texto:
    // desconto, quantidade e cliente digitam em paz, sem o foco fugir.
    useEffect(() => {
        const isTyping = (target: EventTarget | null) =>
            target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "F2" || (event.key === "/" && !isTyping(event.target))) {
                event.preventDefault();
                if (step !== "items") setStep("items");
                requestAnimationFrame(keepScanFocus);
                return;
            }
            if (event.key === "F4") {
                event.preventDefault();
                if (step === "items") goToCheckout();
                else if (step === "checkout" && !createSale.isPending) pay();
                return;
            }
            if (event.key === "Escape") {
                if (step === "checkout") setStep("items");
                else if (step === "items" && scanInput) setScanInput("");
                return;
            }
            if ((event.key === "+" || event.key === "-") && !isTyping(event.target) && cart.length) {
                event.preventDefault();
                const last = cart[cart.length - 1];
                changeQuantity(last.key, event.key === "+" ? 1 : -1);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    });

    function handleScanInput(value: string) {
        // Leitor de código de barras digita caractere a caractere: no código
        // exato (barras ou SKU) o produto entra e o campo limpa. Qualquer
        // outro texto só filtra a grade ao vivo, sem Enter.
        const exact = findExactCode(products, value);
        if (exact) {
            addProduct(exact);
            setScanInput("");
            return;
        }
        setScanInput(value);
    }

    // Grade só com vendáveis: insumo (flag desligada ou categoria Insumos) não aparece.
    const availableProducts = useMemo(
        () => searchPosProducts(products, scanInput, category, allLabel),
        [products, scanInput, category, allLabel],
    );
    const favorites = useMemo(
        () => (!scanInput && category === allLabel ? topSellers(products) : []),
        [products, scanInput, category, allLabel],
    );
    const categories = useMemo(() => [allLabel, ...posCategories(products)], [products, allLabel]);
    const cartCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        for (const item of cart) counts[item.product.id] = (counts[item.product.id] ?? 0) + item.quantity;
        return counts;
    }, [cart]);
    const builderProductIds = useMemo(
        () =>
            new Set(
                products
                    .filter((product) => isPizzaBuilderProduct(product, segment, modules))
                    .map((product) => product.id),
            ),
        [products, segment, modules],
    );

    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    // Desconto claro em % ou R$, sempre limitado ao máximo da loja.
    // Enquanto as configurações carregam, nenhum teto é exibido (sem piscar).
    const maxDiscountPercent = company ? company.maximumDiscount : null;
    const discountCap = subtotal * ((maxDiscountPercent ?? 100) / 100);
    const discountRaw = parseCurrency(discountInput);
    const discountValue = Math.max(
        0,
        Math.min(discountMode === "percent" ? subtotal * (discountRaw / 100) : discountRaw, discountCap, subtotal),
    );
    const total = Math.max(0, Math.round((subtotal - discountValue) * 100) / 100);
    const receivedValue = parseCurrency(receivedAmount);
    const primaryMethod = parts[0]?.method ?? "PIX";
    const deferred = parts.some((part) => DEFERRED.includes(part.method));
    const isCash = parts.some((part) => part.method === "CASH");
    const partAmount = (part: PaymentPart) => (parts.length === 1 ? total : parseCurrency(part.amount));
    const parsedParts = parts.map((part) => ({ method: part.method, amount: partAmount(part) }));
    const cashPartAmount = parsedParts
        .filter((part) => part.method === "CASH")
        .reduce((sum, part) => sum + part.amount, 0);
    const splitValid =
        parts.length === 1 || (parsedParts.every((part) => part.amount > 0) && Math.abs(parsedParts.reduce((sum, part) => sum + part.amount, 0) - total) < 0.01);
    const cashChange = isCash ? { received: receivedValue, change: Math.max(0, receivedValue - cashPartAmount) } : undefined;
    const dropdownCustomers = useMemo(() => {
        const known = new Set(customers.map((customer) => customer.id));
        return [...quickCustomers.filter((customer) => !known.has(customer.id)), ...customers];
    }, [customers, quickCustomers]);
    const selectedCustomer = dropdownCustomers.find((customer) => customer.id === customerId);
    const selectedCustomerName = selectedCustomer ? selectedCustomer.tradeName || selectedCustomer.name : t("pdv.payment.consumer");

    function addProduct(product: Product) {
        // Pizza abre o montador; bebida/produto comum entra direto, como sempre.
        if (isPizzaBuilderProduct(product, segment, modules)) {
            if (!pizzaCatalog) {
                toast.error("Carregando o cardápio do montador… tente de novo em instantes.");
                return;
            }
            setBuilder({ product, initial: emptyPizzaSelection(pizzaCatalog) });
            return;
        }
        setCart((current) => {
            const existing = current.find((item) => item.key === product.id);
            if (!existing) return [...current, { key: product.id, product, quantity: 1, unitPrice: product.price }];
            const available = product.stock - product.reservedStock;
            if (product.trackStock && existing.quantity >= available) return current;
            return current.map((item) => (item.key === product.id ? { ...item, quantity: item.quantity + 1 } : item));
        });
        keepScanFocus();
    }

    function confirmBuilder(selection: PizzaSelection) {
        if (!builder || !pizzaCatalog) return;
        const snapshot = localSnapshot(pizzaCatalog, selection);
        if (!snapshot) return toast.error("Escolha tamanho e sabor(es) para montar a pizza.");
        const line: CartItem = {
            key: builder.editKey ?? `pizza-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            product: builder.product,
            quantity: selection.quantity,
            unitPrice: snapshot.pricing.unitPrice,
            displayName: pizzaDisplayName(snapshot),
            composition: snapshot,
            compositionInput: selectionToInput(selection),
        };
        setCart((current) =>
            builder.editKey
                ? current.map((item) => (item.key === builder.editKey ? line : item))
                : [...current, line],
        );
        setBuilder(null);
        keepScanFocus();
    }

    function editCartItem(key: string) {
        const item = cart.find((entry) => entry.key === key);
        if (!item?.compositionInput || !pizzaCatalog) return;
        setBuilder({
            product: item.product,
            initial: selectionFromInput(item.compositionInput, item.quantity),
            editKey: key,
        });
    }

    function changeQuantity(key: string, delta: number) {
        setCart((current) =>
            current.flatMap((item) => {
                if (item.key !== key) return [item];
                const next = item.quantity + delta;
                if (next <= 0) return [];
                if (item.product.trackStock && next > item.product.stock - item.product.reservedStock) return [item];
                return [{ ...item, quantity: next }];
            }),
        );
    }

    function handleScan() {
        const value = scanInput.trim();
        if (!value) return;
        const exact = findExactCode(products, value);
        if (exact) {
            addProduct(exact);
            setScanInput("");
            return;
        }
        if (availableProducts.length === 1) {
            addProduct(availableProducts[0]);
            setScanInput("");
        }
    }

    function goToCheckout() {
        if (!cart.length) return toast.error(t("pdv.errors.emptyCart"));
        setStep("checkout");
    }

    /** Uma confirmação só: valida e envia a venda direto do fechamento. */
    function pay() {
        if (!cart.length) return toast.error(t("pdv.errors.emptyCart"));
        if (company?.requireCustomer && !customerId) return toast.error(t("pdv.errors.requiresCustomer"));
        if (deferred && !customerId) return toast.error(t("pdv.errors.checkOrCredit"));
        if (deferred && !dueDate) return toast.error(t("pdv.errors.dueDateRequired"));
        if (!splitValid) return toast.error(t("pdv.errors.mismatch"));
        if (isCash && receivedAmount && receivedValue < cashPartAmount) {
            return toast.error("Dinheiro recebido menor que o total em dinheiro.");
        }
        const paymentParts = parsedParts
            .filter((part) => part.amount > 0)
            .map((part) => ({ method: part.method, amount: Math.round(part.amount * 100) / 100 }));
        void createSale
            .mutateAsync({
                customerId: customerId || undefined,
                customerDocument: customerDocument || undefined,
                paymentMethod: primaryMethod,
                payments: paymentParts.length ? paymentParts : [{ method: primaryMethod, amount: Math.round(total * 100) / 100 }],
                dueDate: deferred ? brazilDateTimeToIso(dueDate) : undefined,
                discount: Math.round(discountValue * 100) / 100,
                items: cart.map((item) => ({
                    productId: item.product.id,
                    quantity: item.quantity,
                    ...(item.compositionInput ? { composition: item.compositionInput } : {}),
                })),
            })
            .then((sale) => {
                track("sale_completed", { value: sale.total, currency: "BRL", payment_method: sale.paymentMethod, items: sale.items.length, code: sale.code });
                setSaleResult(sale);
                setStep("done");
            })
            .catch((cause: unknown) => toast.error(cause instanceof Error ? cause.message : t("pdv.errors.saleFailed")));
    }

    /** Limpar: esvazia carrinho e desconto, mantém cliente e etapa. */
    function clearCart() {
        setCart([]);
        setDiscountInput("");
        setScanInput("");
        if (step === "checkout") setStep("items");
        keepScanFocus();
    }

    /** Cancelar: abandona a venda inteira e volta ao início limpo. */
    function cancelSale() {
        resetSale();
        toast.success("Venda cancelada. Nada foi lançado.");
    }

    function resetSale() {
        setCart([]);
        setCustomerId("");
        setDiscountInput("");
        setScanInput("");
        setCustomerDocument("");
        setReceivedAmount("");
        setParts([{ method: company?.defaultPayment ?? "PIX", amount: "" }]);
        setSaleResult(null);
        setStep("items");
        keepScanFocus();
    }

    const cartPanel = (
        <CartPanel
            cart={cart}
            subtotal={subtotal}
            discountValue={discountValue}
            maxDiscount={maxDiscountPercent}
            total={total}
            discountMode={discountMode}
            discountInput={discountInput}
            onDiscountMode={setDiscountMode}
            onQuantity={changeQuantity}
            onEdit={editCartItem}
            onDiscount={setDiscountInput}
        />
    );
    const customerPicker = (
        <CustomerPicker
            customers={dropdownCustomers}
            requireCustomer={Boolean(company?.requireCustomer)}
            customerId={customerId}
            onCustomer={setCustomerId}
            onNewCustomer={() => setNewCustomerOpen(true)}
        />
    );
    const stepActions = (
        <div className="flex gap-2">
            {step === "checkout" && (
                <button type="button" onClick={() => setStep("items")} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-pdv-line text-xs font-bold text-pdv-fg/80 transition hover:bg-pdv-line">
                    <ArrowLeft className="size-4" /> Voltar aos itens
                </button>
            )}
            <button type="button" onClick={clearCart} disabled={!cart.length && !discountInput} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-pdv-line text-xs font-bold text-pdv-fg/80 transition hover:bg-pdv-line disabled:opacity-40">
                <Eraser className="size-4" /> Limpar
            </button>
            <button type="button" onClick={cancelSale} disabled={!cart.length && !customerId} className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-400/40 text-xs font-bold text-red-400 transition hover:bg-red-500/10 disabled:opacity-40">
                <X className="size-4" /> Cancelar venda
            </button>
        </div>
    );

    return (
        <div data-theme={theme} className="mangora-pdv flex min-h-screen flex-col bg-pdv-bg font-[family-name:var(--font-manrope)] text-pdv-fg">
            <PdvHeader session={session} theme={theme} onThemeChange={changeTheme} />

            <div className="flex flex-1 items-start justify-center p-4 lg:p-6">
                {step === "items" && (
                    <div className="grid w-full max-w-6xl flex-1 gap-4 lg:grid-cols-[1fr_400px]">
                        <section className="flex flex-col gap-4">
                            <ScanBar value={scanInput} onChange={handleScanInput} onEnter={handleScan} onClear={() => { setScanInput(""); keepScanFocus(); }} ref={scanRef} />
                            <div className="flex items-center justify-between">
                                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/60">
                                    {scanInput ? t("pdv.scan.resultsFor", { term: scanInput }) : t("pdv.steps.catalog")}
                                </p>
                                <span className="rounded-full bg-pdv-line px-2.5 py-1 font-mono text-[10px] font-bold text-pdv-fg/60">{availableProducts.length} produto(s)</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {categories.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => setCategory(item)}
                                        className={`rounded-full px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                                            category === item ? "bg-pdv-gold text-ink" : "bg-pdv-line text-pdv-fg/60 hover:bg-pdv-line"
                                        }`}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                            {pizzaBuilderEnabled && (!builderProductIds.size || !pizzaCatalog?.sizes.length || !pizzaCatalog?.flavors.length) && (
                                <div className="rounded-2xl border border-pdv-gold/50 bg-pdv-gold/10 px-4 py-3 text-sm text-pdv-fg">
                                    <p className="font-black">Montador de pizza ainda não configurado</p>
                                    <p className="mt-1 text-pdv-fg/70">Cadastre tamanhos e sabores e marque um produto como pizza montável para vender meio a meio, com borda e observações aqui no PDV.</p>
                                    <a href="/produtos" className="mt-2 inline-block font-black text-orange underline">Configurar montador em Produtos</a>
                                </div>
                            )}
                            <ProductGrid products={availableProducts} favorites={favorites} loading={loadingOptions} cartCounts={cartCounts} builderProductIds={builderProductIds} onAdd={addProduct} onChangeQuantity={changeQuantity} />
                        </section>
                        <aside className="flex flex-col gap-4">
                            {customerPicker}
                            {cartPanel}
                            <button type="button" onClick={goToCheckout} disabled={!cart.length} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-orange font-[family-name:var(--font-bricolage)] text-base font-black text-white shadow-lg shadow-orange-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
                                Fechar venda — {formatCurrency(total)}
                            </button>
                            {stepActions}
                            <p className="text-center font-mono text-[10px] text-pdv-fg/40">F4 fecha a venda · o resumo continua editável no pagamento</p>
                        </aside>
                    </div>
                )}

                {step === "checkout" && (
                    <div className="grid w-full max-w-6xl gap-4 lg:grid-cols-[1fr_400px]">
                        <section className="flex flex-col gap-4">
                            {customerPicker}
                            <PaymentStep
                                parts={parts}
                                onPartsChange={setParts}
                                dueDate={dueDate}
                                onDueDate={setDueDate}
                                customerDocument={customerDocument}
                                onCustomerDocument={setCustomerDocument}
                                total={total}
                                onPay={pay}
                                paying={createSale.isPending}
                                receivedAmount={receivedAmount}
                                onReceivedAmount={setReceivedAmount}
                            />
                            {stepActions}
                        </section>
                        <aside className="flex flex-col gap-4">
                            {cartPanel}
                            <SalePreview cart={cart} subtotal={subtotal} discount={discountValue} total={total} customerName={selectedCustomerName} payments={parsedParts} customerDocument={customerDocument || undefined} received={cashChange?.received} change={cashChange?.change} />
                        </aside>
                    </div>
                )}

                {step === "done" && saleResult && (
                    <DoneStep sale={saleResult} company={company ?? null} received={cashChange?.received} change={cashChange?.change} onFinish={resetSale} />
                )}
            </div>

            <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 border-t border-pdv-line bg-pdv-panel px-4 py-2 font-mono text-[10px] font-semibold text-pdv-fg/60">
                {step === "items" && "F2 ou / buscar · +/− quantidade do último item · F4 fechar venda · Esc limpar busca"}
                {step === "checkout" && "F4 confirmar pagamento · Esc voltar aos itens · 1–4 forma de pagamento"}
                {step === "done" && "Venda finalizada"}
            </footer>

            {builder && pizzaCatalog && (
                <PizzaBuilderModal
                    productName={builder.product.name}
                    catalog={pizzaCatalog}
                    initial={builder.initial}
                    onConfirm={confirmBuilder}
                    onClose={() => setBuilder(null)}
                />
            )}
            {newCustomerOpen && (
                <NewCustomerModal onCreated={(customer) => { setQuickCustomers((prev) => [...prev, customer]); setCustomerId(customer.id); setNewCustomerOpen(false); }} onClose={() => setNewCustomerOpen(false)} />
            )}
        </div>
    );
}
