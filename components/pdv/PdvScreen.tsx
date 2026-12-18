"use client";

import { updateBillingAccess } from "@/lib/billing/access";

import { useFormatters } from "@/i18n/provider";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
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
import OpenAccountsRail from "./OpenAccountsRail";
import SettleDialog from "./SettleDialog";
import { usePosCharges, type PosChargesFilter } from "@/features/pos-settlements/hooks/usePosSettlements";
import type { PosCharge } from "@/types/pos-settlement";
import NewCustomerModal from "./NewCustomerModal";
import PizzaBuilderModal from "./PizzaBuilderModal";
import ItemBuilderModal from "./ItemBuilderModal";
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
import { useItemBuilderCatalog } from "@/features/item-builder/hooks/useItemBuilder";
import {
    builderKindOf,
    emptyOptionSelection,
    isOptionBuilderKind,
    localOptionSnapshot,
    optionDisplayName,
    optionSelectionFromInput,
    optionSelectionToInput,
    type OptionSelection,
} from "@/lib/item-builder";
import type { OptionBuilderKind } from "@/types/item-builder";
import { useCreateOrder } from "@/features/orders/hooks/useOrders";
import { useTables } from "@/features/tables/hooks/useTables";
import { destinationForFulfillment, tableDisplayName, ticketFromOrder, ticketFromSale } from "@/lib/kitchen-ticket";
import { useKitchenTicketPrinter } from "@/components/printing/KitchenTicket";
import TablePicker from "@/components/tables/TablePicker";
import type { Product } from "@/types/product";

/**
 * Terminal de vendas em 3 colunas: venda em destaque à esquerda (busca e
 * grade de vendáveis; no fechamento, o pagamento), carrinho/atendimento
 * no centro e contas abertas menores à direita (mesas, pedidos pendentes
 * e vendas a receber, com fechamento rápido num clique). Tablet vira
 * 2 colunas com as abertas em gaveta; celular, abas Venda/Abertas.
 * Erro se corrige sem perder o pedido: Voltar, Cancelar e Limpar
 * existem em todas as etapas.
 */
type Step = "items" | "checkout" | "done";
/** Atendimento do restaurante: balcão, mesa do salão, retirada ou delivery. */
type ServiceMode = "COUNTER" | "TABLE" | "PICKUP" | "DELIVERY";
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
    // A sessão não traz presetSegment/modules: quem manda é a configuração
    // atual da loja (override do dono vale no caixa); sessão é só fallback
    // enquanto as configurações carregam.
    const segment = normalizeSegment(company?.presetSegment ?? company?.segment ?? session.company.presetSegment ?? session.company.segment);
    const modules = useMemo(
        () => resolveModules(segment, company?.modules ?? session.company.modules),
        [segment, company?.modules, session.company.modules],
    );
    const pizzaBuilderEnabled = segment === "RESTAURANT" && modules.has("pizzaBuilder");
    // Mesas + comanda: só restaurante. Mercado e os demais segmentos veem
    // o PDV exatamente como antes (sem seletor, sem busca de mesas).
    const tablesEnabled = segment === "RESTAURANT" && modules.has("tables");
    const restaurantService = segment === "RESTAURANT" && (tablesEnabled || modules.has("kitchen"));
    const { data: tables } = useTables(tablesEnabled);
    const createOrder = useCreateOrder();
    const printer = useKitchenTicketPrinter();
    // ?mesa=<id> (tela de Mesas, "Lançar itens") já abre no atendimento Mesa.
    const mesaParam = useSearchParams().get("mesa");
    const [serviceMode, setServiceMode] = useState<ServiceMode>(mesaParam ? "TABLE" : "COUNTER");
    const [selectedTableId, setSelectedTableId] = useState<string | null>(mesaParam);
    const [orderNotes, setOrderNotes] = useState("");
    const selectedTable = (tables ?? []).find((table) => table.id === selectedTableId) ?? null;
    const tableMode = tablesEnabled && serviceMode === "TABLE";
    const { data: pizzaCatalog, isError: pizzaCatalogError, refetch: refetchPizzaCatalog } = usePizzaCatalog(pizzaBuilderEnabled);
    const { data: itemCatalog, isError: itemCatalogError, refetch: refetchItemCatalog } = useItemBuilderCatalog(pizzaBuilderEnabled);
    const [builder, setBuilder] = useState<{
        product: Product;
        initial: PizzaSelection;
        editKey?: string;
    } | null>(null);
    const [optionBuilder, setOptionBuilder] = useState<{
        product: Product;
        kind: OptionBuilderKind;
        initial: OptionSelection;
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
    // Cliente: input apertadinho inline no card, sugestões por cima do
    // carrinho; modal só para criar cliente novo.
    const [quickCustomers, setQuickCustomers] = useState<Customer[]>([]);
    const [saleResult, setSaleResult] = useState<Sale | null>(null);
    // Coluna de contas abertas: filtro, conta em fechamento e como ela
    // aparece fora do desktop (aba no celular, gaveta no tablet).
    const [railFilter, setRailFilter] = useState<PosChargesFilter>("OPEN");
    const [settleTarget, setSettleTarget] = useState<{
        charge: PosCharge;
        correctsSettlementId: string | null;
    } | null>(null);
    const [mobileTab, setMobileTab] = useState<"sale" | "accounts">("sale");
    const [accountsDrawerOpen, setAccountsDrawerOpen] = useState(false);
    const posCharges = usePosCharges(railFilter);
    const canManageSettlements = ["OWNER", "ADMIN", "MANAGER"].includes(session.membership.role);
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
            if (settleTarget || newCustomerOpen) return;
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
                    .filter((product) => builderKindOf(product, segment, modules) !== null)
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

    function addProduct(product: Product) {
        // Item montado abre o montador do seu tipo (pizza, hambúrguer,
        // sushi, almoço, genérico); produto comum entra direto, como sempre.
        const kind = builderKindOf(product, segment, modules);
        if (kind && isOptionBuilderKind(kind)) {
            if (!itemCatalog) {
                if (itemCatalogError) {
                    toast.error("Não foi possível carregar o montador. Tentando de novo…");
                    void refetchItemCatalog();
                } else {
                    toast.error("Carregando o montador… tente de novo em instantes.");
                }
                return;
            }
            setOptionBuilder({ product, kind, initial: emptyOptionSelection() });
            return;
        }
        if (isPizzaBuilderProduct(product, segment, modules)) {
            if (!pizzaCatalog) {
                if (pizzaCatalogError) {
                    toast.error("Não foi possível carregar o cardápio do montador. Tentando de novo…");
                    void refetchPizzaCatalog();
                } else {
                    toast.error("Carregando o cardápio do montador… tente de novo em instantes.");
                }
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

    function confirmOptionBuilder(selection: OptionSelection) {
        if (!optionBuilder || !itemCatalog) return;
        const catalog = itemCatalog.kinds[optionBuilder.kind];
        const snapshot = localOptionSnapshot(optionBuilder.kind, catalog, optionBuilder.product.price, selection);
        if (!snapshot) return toast.error("Complete as escolhas obrigatórias do montador.");
        const line: CartItem = {
            key: optionBuilder.editKey ?? `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            product: optionBuilder.product,
            quantity: selection.quantity,
            unitPrice: snapshot.pricing.unitPrice,
            displayName: optionDisplayName(optionBuilder.product.name, snapshot),
            composition: snapshot,
            compositionInput: optionSelectionToInput(optionBuilder.kind, selection),
        };
        setCart((current) =>
            optionBuilder.editKey
                ? current.map((item) => (item.key === optionBuilder.editKey ? line : item))
                : [...current, line],
        );
        setOptionBuilder(null);
        keepScanFocus();
    }

    function editCartItem(key: string) {
        const item = cart.find((entry) => entry.key === key);
        if (!item?.compositionInput) return;
        if ("selections" in item.compositionInput && isOptionBuilderKind(item.compositionInput.kind)) {
            setOptionBuilder({
                product: item.product,
                kind: item.compositionInput.kind,
                initial: optionSelectionFromInput(item.compositionInput, item.quantity),
                editKey: key,
            });
            return;
        }
        if (!pizzaCatalog || !("sizeId" in item.compositionInput)) return;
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
        // Na mesa não há fechamento agora: lança o pedido na conta dela.
        if (tableMode) return launchOnTable();
        setStep("checkout");
    }

    /** Lança os itens como pedido aberto na mesa; a conta fecha depois, em Mesas. */
    function launchOnTable() {
        if (!cart.length) return toast.error(t("pdv.errors.emptyCart"));
        if (!selectedTable) return toast.error("Clique na mesa do cliente para lançar os itens.");
        const table = selectedTable;
        void createOrder
            .mutateAsync({
                ...(customerId ? { customerId } : { customerName: tableDisplayName(table.name) }),
                channel: "COUNTER",
                fulfillment: "ON_SITE",
                tableId: table.id,
                tableLabel: table.name,
                scheduledAt: new Date().toISOString(),
                discount: Math.round(discountValue * 100) / 100,
                notes: orderNotes.trim() || undefined,
                items: cart.map((item) => ({
                    productId: item.product.id,
                    quantity: item.quantity,
                    ...(item.compositionInput ? { composition: item.compositionInput } : {}),
                })),
            })
            .then((order) => {
                toast.success(`Pedido #${order.number} lançado na ${tableDisplayName(table.name)}. A conta continua aberta na mesa.`);
                setCart([]);
                setDiscountInput("");
                setOrderNotes("");
                setScanInput("");
                keepScanFocus();
                if (company?.kitchenAutoPrint) {
                    void printer.autoPrint(ticketFromOrder(order), company.kitchenPrintFormat ?? "THERMAL_80");
                }
            })
            .catch((cause: unknown) => toast.error(cause instanceof Error ? cause.message : "Não foi possível lançar o pedido na mesa."));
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
                // Comanda automática da venda concluída, com o destino do atendimento.
                if (restaurantService && company?.kitchenAutoPrint) {
                    const destination =
                        serviceMode === "TABLE"
                            ? destinationForFulfillment("ON_SITE", selectedTable?.name)
                            : destinationForFulfillment(serviceMode);
                    void printer.autoPrint(
                        ticketFromSale(sale, destination, orderNotes),
                        company.kitchenPrintFormat ?? "THERMAL_80",
                    );
                }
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
        setOrderNotes("");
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
        <div className="flex shrink-0 gap-2">
            {step === "checkout" && (
                <button type="button" onClick={() => setStep("items")} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-pdv-line text-xs font-bold text-pdv-fg/80 transition hover:bg-pdv-line">
                    <ArrowLeft className="size-4" /> Voltar aos itens
                </button>
            )}
            <button type="button" onClick={clearCart} disabled={!cart.length && !discountInput} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-pdv-line text-xs font-bold text-pdv-fg/80 transition hover:bg-pdv-line disabled:opacity-40">
                <Eraser className="size-4" /> Limpar
            </button>
            <button type="button" onClick={cancelSale} disabled={!cart.length && !customerId} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-400/40 text-xs font-bold text-red-400 transition hover:bg-red-500/10 disabled:opacity-40">
                <X className="size-4" /> Cancelar venda
            </button>
        </div>
    );


    const serviceModes: { mode: ServiceMode; label: string }[] = [
        { mode: "COUNTER", label: "Balcão" },
        ...(tablesEnabled ? [{ mode: "TABLE" as ServiceMode, label: "Mesa" }] : []),
        { mode: "PICKUP", label: "Retirada" },
        { mode: "DELIVERY", label: "Delivery" },
    ];
    const servicePanel = restaurantService ? (
        <section aria-label="Atendimento" className="flex shrink-0 flex-col gap-2 rounded-2xl border border-pdv-line bg-pdv-panel p-3">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/60">Atendimento</p>
            <div className={`grid gap-1.5 ${tablesEnabled ? "grid-cols-4" : "grid-cols-3"}`} role="group" aria-label="Tipo de atendimento">
                {serviceModes.map(({ mode, label }) => (
                    <button
                        key={mode}
                        type="button"
                        aria-pressed={serviceMode === mode}
                        onClick={() => setServiceMode(mode)}
                        className={`h-9 rounded-xl text-xs font-black transition ${serviceMode === mode ? "bg-orange text-white" : "bg-pdv-line text-pdv-fg/70 hover:text-pdv-fg"}`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            {tableMode && (
                (tables ?? []).some((table) => table.active) ? (
                    <TablePicker
                        tables={tables ?? []}
                        selectedId={selectedTableId}
                        onSelect={(table) => setSelectedTableId(table.id)}
                        formatCurrency={(value) => formatCurrency(value)}
                        variant="pdv"
                    />
                ) : (
                    <p className="rounded-xl bg-pdv-line px-3 py-2.5 text-xs font-semibold text-pdv-fg/70">
                        Nenhuma mesa cadastrada ainda. Cadastre em <a href="/mesas" className="font-black text-orange underline">Mesas</a> (ex.: 10 mesas) e volte para clicar na mesa do cliente.
                    </p>
                )
            )}
            <label className="flex items-center gap-2">
                <span className="shrink-0 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-pdv-fg/60">Obs.</span>
                <input
                    value={orderNotes}
                    onChange={(event) => setOrderNotes(event.target.value)}
                    maxLength={1000}
                    aria-label="Observação do pedido"
                    placeholder="Observação: sem cebola, ponto da carne, entregar na varanda…"
                    className="h-9 min-w-0 flex-1 rounded-xl border border-pdv-line bg-pdv-bg px-3 text-[13px] text-pdv-fg outline-none placeholder:text-pdv-fg/40 focus:border-orange"
                />
            </label>
        </section>
    ) : null;

    const accountsRail = (
        <OpenAccountsRail
            charges={posCharges.charges}
            openCount={posCharges.openCharges.length}
            openTotal={posCharges.openTotal}
            filter={railFilter}
            onFilterChange={setRailFilter}
            loading={posCharges.isLoading}
            error={posCharges.error ? posCharges.error.message : null}
            onRetry={posCharges.refetch}
            selectedId={settleTarget?.charge.id ?? null}
            onSelect={(charge) => {
                setAccountsDrawerOpen(false);
                setSettleTarget({ charge, correctsSettlementId: null });
            }}
        />
    );
    const railAside = <aside className="hidden min-h-0 xl:flex">{accountsRail}</aside>;
    // Celular: abas Venda/Abertas. Tablet: botao que abre a gaveta.
    const accountsToolbar = (
        <>
            <div className="grid grid-cols-2 gap-1.5 lg:hidden" role="group" aria-label={t("pdv.openAccounts.aria")}>
                {(
                    [
                        ["sale", t("pdv.openAccounts.tabs.sale")],
                        [
                            "accounts",
                            `${t("pdv.openAccounts.tabs.accounts")} (${posCharges.openCharges.length})`,
                        ],
                    ] as const
                ).map(([tab, label]) => (
                    <button
                        key={tab}
                        type="button"
                        aria-pressed={mobileTab === tab}
                        onClick={() => setMobileTab(tab)}
                        className={`h-11 rounded-xl text-sm font-black transition ${mobileTab === tab ? "bg-orange text-white" : "bg-pdv-line text-pdv-fg/70"}`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            <button
                type="button"
                onClick={() => setAccountsDrawerOpen(true)}
                className="hidden h-11 items-center justify-center gap-2 rounded-xl border border-pdv-line bg-pdv-panel text-sm font-black text-pdv-fg transition hover:border-pdv-gold lg:flex xl:hidden"
            >
                {t("pdv.openAccounts.tabs.accounts")} ({posCharges.openCharges.length}) ·{" "}
                {formatCurrency(posCharges.openTotal)}
            </button>
            {mobileTab === "accounts" && (
                <div className="flex h-[calc(100dvh-13rem)] min-h-0 lg:hidden">{accountsRail}</div>
            )}
        </>
    );
    const saleGridClass = (base: string) =>
        `${base} ${mobileTab === "accounts" ? "hidden lg:grid" : "grid"}`;

    return (
        <div data-theme={theme} className="mangora-pdv flex min-h-screen flex-col bg-pdv-bg font-[family-name:var(--font-manrope)] text-pdv-fg lg:h-screen lg:overflow-hidden">
            <PdvHeader session={session} theme={theme} onThemeChange={changeTheme} />

            <div className="mx-auto flex w-full max-w-[1600px] min-h-0 flex-1 flex-col gap-3 p-4 lg:p-4 xl:p-5">
                {accountsToolbar}
                {step === "items" && (
                    <div className={saleGridClass("min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px_300px]")}>
                        <section className="flex min-h-0 flex-col gap-4">
                            <ScanBar value={scanInput} onChange={handleScanInput} onEnter={handleScan} onClear={() => { setScanInput(""); keepScanFocus(); }} ref={scanRef} />
                            {scanInput && (
                                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pdv-fg/60">
                                    {t("pdv.scan.resultsFor", { term: scanInput })}
                                </p>
                            )}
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
                            <ProductGrid products={availableProducts} favorites={favorites} loading={loadingOptions} cartCounts={cartCounts} builderProductIds={builderProductIds} onAdd={addProduct} onChangeQuantity={changeQuantity} />
                        </section>
                        <aside className="flex min-h-0 flex-col gap-3">
                            {servicePanel}
                            {customerPicker}
                            {cartPanel}
                            {tableMode ? (
                                <button type="button" onClick={launchOnTable} disabled={!cart.length || !selectedTable || createOrder.isPending} className="flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-orange font-[family-name:var(--font-bricolage)] text-base font-black text-white shadow-lg shadow-orange-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
                                    {createOrder.isPending
                                        ? "Lançando…"
                                        : selectedTable
                                          ? `Lançar na ${tableDisplayName(selectedTable.name)} — ${formatCurrency(total)}`
                                          : "Clique na mesa do cliente"}
                                </button>
                            ) : (
                                <button type="button" onClick={goToCheckout} disabled={!cart.length} className="flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-orange font-[family-name:var(--font-bricolage)] text-base font-black text-white shadow-lg shadow-orange-950/50 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
                                    Fechar venda — {formatCurrency(total)}
                                </button>
                            )}
                            {stepActions}
                        </aside>
                        {railAside}
                    </div>
                )}

                {step === "checkout" && (
                    <div className={saleGridClass("min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px_300px]")}>
                        <section className="flex min-h-0 flex-col gap-4 lg:overflow-y-auto lg:pr-1">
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
                        </section>
                        <aside className="flex min-h-0 flex-col gap-3">
                            {customerPicker}
                            {cartPanel}
                            {stepActions}
                        </aside>
                        {railAside}
                    </div>
                )}

                {step === "done" && saleResult && (
                    <div className={saleGridClass("min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_300px]")}>
                        <div className="flex min-h-0 items-start justify-center overflow-y-auto">
                            <DoneStep sale={saleResult} company={company ?? null} received={cashChange?.received} change={cashChange?.change} onFinish={resetSale} />
                        </div>
                        {railAside}
                    </div>
                )}
            </div>

            {optionBuilder && itemCatalog && (
                <ItemBuilderModal
                    productName={optionBuilder.product.name}
                    basePrice={optionBuilder.product.price}
                    kind={optionBuilder.kind}
                    catalog={itemCatalog.kinds[optionBuilder.kind]}
                    initial={optionBuilder.initial}
                    onConfirm={confirmOptionBuilder}
                    onClose={() => setOptionBuilder(null)}
                />
            )}
            {builder && pizzaCatalog && (
                <PizzaBuilderModal
                    productName={builder.product.name}
                    catalog={pizzaCatalog}
                    initial={builder.initial}
                    onConfirm={confirmBuilder}
                    onClose={() => setBuilder(null)}
                />
            )}
            {accountsDrawerOpen && (
                <div
                    className="fixed inset-0 z-40 hidden bg-black/60 lg:block xl:hidden"
                    onClick={() => setAccountsDrawerOpen(false)}
                >
                    <div
                        className="absolute right-0 top-0 flex h-full w-[340px] max-w-[90vw] p-3"
                        onClick={(event) => event.stopPropagation()}
                    >
                        {accountsRail}
                    </div>
                </div>
            )}
            {settleTarget && (
                <SettleDialog
                    key={`${settleTarget.charge.id}:${settleTarget.correctsSettlementId ?? ""}`}
                    charge={settleTarget.charge}
                    canManage={canManageSettlements}
                    maximumDiscountPercent={company?.maximumDiscount ?? null}
                    correctsSettlementId={settleTarget.correctsSettlementId}
                    onLaunchCorrection={(charge, correctsSettlementId) =>
                        setSettleTarget({ charge, correctsSettlementId })
                    }
                    onClose={() => setSettleTarget(null)}
                />
            )}
            {printer.printArea}
            {newCustomerOpen && (
                <NewCustomerModal onCreated={(customer) => { setQuickCustomers((prev) => [...prev, customer]); setCustomerId(customer.id); setNewCustomerOpen(false); }} onClose={() => setNewCustomerOpen(false)} />
            )}
        </div>
    );
}
