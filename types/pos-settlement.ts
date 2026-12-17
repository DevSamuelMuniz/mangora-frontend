import type { FulfillmentMethod, OrderChannel } from "@/types/order";
import type { PizzaCompositionSnapshot } from "@/types/pizza-builder";
import type { PaymentMethod } from "@/types/sale";

/**
 * Contrato real da baixa posterior do PDV (backend mergeado):
 * contas abertas/pendentes (mesa, pedido avulso, venda a receber) e
 * fechamento rápido idempotente. Prefixo da API é resolvido pelo
 * apiRequest (`/api/backend`), como nas demais rotas.
 *
 * GET  /pos-settlements/charges?paymentStatus=&fulfillment=
 *      Sem filtro: só PENDING/PARTIALLY_PAID, mais antigas primeiro.
 * GET  /pos-settlements/charges/:chargeType/:targetId
 *      Mesmo objeto + items[] + settlements[] (histórico com autor).
 * POST /pos-settlements/charges/:chargeType/:targetId/payments
 *      Baixa total/parcial; idempotencyKey é gerada pela tela por
 *      tentativa (retry com a mesma chave devolve a baixa gravada).
 * POST /pos-settlements/:settlementId/reverse   (gestor)
 * POST /pos-settlements/charges/:chargeType/:targetId/cancel (gestor)
 *
 * Erros vêm em pt-BR do servidor (400/403/404/409) e são exibidos
 * como vieram — a tela nunca inventa sucesso.
 */

export type PosChargeType = "TABLE" | "ORDER" | "SALE";
export type PosPaymentStatus = "PENDING" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";

export type PosChargeOrder = {
    id: string;
    code: string;
    status: string;
    fulfillment: FulfillmentMethod | null;
    total: number;
    paidAmount: number;
    discountAmount: number;
    remainingAmount: number;
    customerName: string | null;
    createdAt: string;
    itemsCount: number;
};

export type PosCharge = {
    /** Chave estável da lista, ex.: "table:<uuid>". */
    id: string;
    chargeType: PosChargeType;
    /** Id da mesa, do pedido ou da venda. */
    targetId: string;
    code: string;
    fulfillment: FulfillmentMethod | null;
    channel: OrderChannel | null;
    table: { id: string; name: string } | null;
    tableLabel: string | null;
    customerName: string | null;
    customerPhone: string | null;
    /** Status da origem (OPEN, READY, COMPLETED, CANCELLED…). */
    status: string;
    paymentStatus: PosPaymentStatus;
    total: number;
    paidAmount: number;
    discountAmount: number;
    tipAmount: number;
    remainingAmount: number;
    openedAt: string;
    elapsedSeconds: number;
    ageMinutes: number;
    itemsCount: number;
    orders: PosChargeOrder[];
    saleId: string | null;
    orderId: string | null;
    dueDate: string | null;
};

export type PosChargeItem = {
    id: string;
    productId: string | null;
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    composition: PizzaCompositionSnapshot | null;
};

export type PosSettlementKind = "PAYMENT" | "REVERSAL";

export type PosSettlementAllocation = {
    orderId: string | null;
    saleId: string | null;
    appliedAmount: number;
    discountAmount: number;
    tipAmount: number;
};

/** Baixa (ou estorno) gravada, com o rastro de quem fez. */
export type PosSettlement = {
    id: string;
    kind: PosSettlementKind;
    chargeType: PosChargeType;
    tableId: string | null;
    orderId: string | null;
    saleId: string | null;
    idempotencyKey: string;
    /** Quando kind=REVERSAL, a baixa original que este estorno desfaz. */
    reversalOfId: string | null;
    /** Baixa estornada que esta baixa corrige (estornar + relançar). */
    correctsSettlementId: string | null;
    paymentMethod: PaymentMethod;
    /** Quanto abateu do restante (sem desconto/gorjeta). */
    appliedAmount: number;
    discountAmount: number;
    tipAmount: number;
    /** Valor entregue pelo cliente. */
    receivedAmount: number;
    /** Dinheiro que ficou na loja: min(entregue, aplicado + gorjeta). */
    keptAmount: number;
    changeAmount: number;
    /** Entregue - (aplicado + gorjeta): positivo troco, negativo faltou. */
    differenceAmount: number;
    /** Faltou aceito pelo gestor para fechar mesmo assim. */
    shortageAmount: number;
    remainingBefore: number;
    remainingAfter: number;
    note: string | null;
    complaint: string | null;
    /** Motivo do estorno/cancelamento, quando houver. */
    reason: string | null;
    createdByUserId: string | null;
    createdByName: string;
    createdAt: string;
    allocations: PosSettlementAllocation[];
};

export type PosChargeDetail = PosCharge & {
    items: PosChargeItem[];
    settlements: PosSettlement[];
};

export type CreatePosSettlementInput = {
    chargeType: PosChargeType;
    targetId: string;
    /** UUID gerado pela tela por tentativa; retry reusa a mesma chave. */
    idempotencyKey: string;
    paymentMethod: PaymentMethod;
    /** Valor entregue pelo cliente (mão, maquininha ou Pix). */
    receivedAmount: number;
    /**
     * Quanto abate do restante. Omitido = máximo que o entregue cobre
     * (parcial se entregou menos que o restante, total se cobriu).
     */
    appliedAmount?: number;
    discountAmount?: number;
    tipAmount?: number;
    /** Fechar mesmo faltando (gestor); a diferença não vira desconto. */
    acceptShortage?: boolean;
    note?: string;
    complaint?: string;
    correctsSettlementId?: string;
};

export type CreatePosSettlementResult = {
    settlement: PosSettlement;
    /** Conta atualizada com detalhe; null se ela sumiu na conversão. */
    charge: PosChargeDetail | null;
    convertedSaleIds: string[];
    idempotentReplay: boolean;
};

export type ReversePosSettlementResult = {
    settlement: PosSettlement;
    idempotentReplay: boolean;
    /** Contas reabertas pelo estorno (pedido convertido volta como SALE). */
    reopenedCharges: PosCharge[];
};

export type CancelPosChargeResult = {
    charge: PosChargeDetail;
    reversedSettlementIds: string[];
    alreadyCancelled: boolean;
};
