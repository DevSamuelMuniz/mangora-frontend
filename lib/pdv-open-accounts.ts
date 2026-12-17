import type { PosCharge, PosPaymentStatus } from "@/types/pos-settlement";

/**
 * Contas abertas do PDV (coluna da direita) e matemática do fechamento
 * rápido, espelhando o cálculo do servidor (settlement-math do backend)
 * para a tela mostrar troco/faltou/restante antes de confirmar. Quem
 * manda no valor gravado é o servidor: ele recalcula tudo e rejeita
 * baixa acima do restante, desconto acima do restante, faltou sem
 * aceitar e cheque/fiado como baixa.
 *
 * Vocabulário: `applied` abate o restante; desconto também abate;
 * gorjeta soma ao devido mas não abate a conta; entregue a mais vira
 * troco; entregue a menos, com a baixa pedida maior que o entregue, é
 * faltou (fechar assim exige gestor e não vira desconto).
 */

export function roundMoney(value: number): number {
    return Math.round(value * 100) / 100;
}

export function isOpenCharge(charge: Pick<PosCharge, "paymentStatus">): boolean {
    return charge.paymentStatus === "PENDING" || charge.paymentStatus === "PARTIALLY_PAID";
}

const STATUS_ORDER: Record<PosPaymentStatus, number> = {
    PENDING: 0,
    PARTIALLY_PAID: 1,
    PAID: 2,
    CANCELLED: 3,
};

/**
 * Lista única da coluna: pendente/parcial primeiro, mais antiga (mais
 * urgente) no topo; pagas e canceladas depois, mais recentes primeiro.
 * Duplicadas (mesma conta vinda de duas consultas de status) entram uma
 * vez só, valendo a primeira ocorrência.
 */
export function mergeCharges(...lists: PosCharge[][]): PosCharge[] {
    const byId = new Map<string, PosCharge>();
    for (const list of lists) {
        for (const charge of list) {
            if (!byId.has(charge.id)) byId.set(charge.id, charge);
        }
    }
    return [...byId.values()].sort((a, b) => {
        const openA = isOpenCharge(a);
        const openB = isOpenCharge(b);
        if (openA !== openB) return openA ? -1 : 1;
        if (openA) return a.openedAt.localeCompare(b.openedAt);
        return (
            STATUS_ORDER[a.paymentStatus] - STATUS_ORDER[b.paymentStatus] ||
            b.openedAt.localeCompare(a.openedAt)
        );
    });
}

/** Minutos de conta aberta, andando na tela a partir do openedAt. */
export function elapsedMinutes(charge: Pick<PosCharge, "openedAt" | "ageMinutes">, now = new Date()): number {
    const opened = new Date(charge.openedAt).getTime();
    if (!Number.isFinite(opened)) return Math.max(0, charge.ageMinutes);
    return Math.max(0, Math.floor((now.getTime() - opened) / 60_000));
}

/** Conta aberta há muito tempo merece destaque visual no pico. */
export function isStaleCharge(
    charge: Pick<PosCharge, "openedAt" | "ageMinutes" | "paymentStatus">,
    now = new Date(),
    thresholdMinutes = 45,
): boolean {
    return isOpenCharge(charge) && elapsedMinutes(charge, now) > thresholdMinutes;
}

export type SettlementMath = {
    remainingBefore: number;
    discount: number;
    tip: number;
    /** Quanto desta baixa abate do restante (sem desconto/gorjeta). */
    applied: number;
    /** Valor entregue (informado ou o devido exato). */
    received: number;
    /** applied + tip: o que o cliente precisa entregar para esta baixa. */
    due: number;
    /** Troco quando entregou a mais. */
    change: number;
    /** Faltou quando a baixa pedida é maior que o entregue. */
    shortage: number;
    remainingAfter: number;
    fullySettled: boolean;
    /** Desconto maior que o restante: o servidor rejeita (400). */
    discountTooBig: boolean;
    /** Baixa maior que o restante após o desconto: o servidor rejeita. */
    appliedTooBig: boolean;
    /** Nada abate, desconta nem gorjeta: baixa vazia, o servidor rejeita. */
    empty: boolean;
};

/**
 * Matemática do fechamento rápido, em centavos. `applied` e `received`
 * são opcionais como no contrato: sem `applied`, abate o máximo que o
 * entregue cobre; sem `received`, assume o devido exato (sem troco).
 */
export function settlementMath(input: {
    remainingAmount: number;
    discount?: number;
    tip?: number;
    received?: number | null;
    applied?: number | null;
}): SettlementMath {
    const cents = (value: number) => Math.round(Math.max(0, value) * 100);
    const remainingBefore = cents(input.remainingAmount);
    const discount = cents(input.discount ?? 0);
    const tip = cents(input.tip ?? 0);
    const maxApplied = Math.max(0, remainingBefore - discount);
    const receivedInput = input.received == null ? null : cents(input.received);

    let applied: number;
    if (input.applied != null) {
        applied = cents(input.applied);
    } else if (receivedInput != null) {
        applied = Math.max(0, Math.min(maxApplied, receivedInput - tip));
    } else {
        applied = maxApplied;
    }
    const due = applied + tip;
    const received = receivedInput ?? due;
    const difference = received - due;
    const remainingAfter = Math.max(0, remainingBefore - discount - applied);

    return {
        remainingBefore: remainingBefore / 100,
        discount: discount / 100,
        tip: tip / 100,
        applied: applied / 100,
        received: received / 100,
        due: due / 100,
        change: Math.max(0, difference) / 100,
        shortage: Math.max(0, -difference) / 100,
        remainingAfter: remainingAfter / 100,
        fullySettled: remainingAfter <= 0,
        discountTooBig: discount > remainingBefore,
        appliedTooBig: applied > maxApplied,
        empty: applied === 0 && discount === 0 && tip === 0,
    };
}

/** UUID de idempotência de uma tentativa de baixa/estorno/cancelamento. */
export function createIdempotencyKey(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `pdv-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Guarda a chave da tentativa em andamento: retry do mesmo payload
 * (duplo clique, rede caiu) reusa a chave e o servidor devolve a baixa
 * já gravada; mudou valor/forma/motivo, é tentativa nova e a chave muda.
 * Depois do sucesso, `clear()` faz a próxima baixa nascer com chave nova.
 */
export class IdempotencyAttempt {
    private fingerprint: string | null = null;
    private key: string | null = null;

    keyFor(fingerprint: string): string {
        if (this.key === null || this.fingerprint !== fingerprint) {
            this.fingerprint = fingerprint;
            this.key = createIdempotencyKey();
        }
        return this.key;
    }

    clear(): void {
        this.fingerprint = null;
        this.key = null;
    }
}
