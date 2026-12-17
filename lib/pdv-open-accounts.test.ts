import { describe, expect, it } from "vitest";

import {
    IdempotencyAttempt,
    elapsedMinutes,
    isStaleCharge,
    mergeCharges,
    settlementMath,
} from "./pdv-open-accounts";
import type { PosCharge } from "@/types/pos-settlement";

function charge(partial: Partial<PosCharge>): PosCharge {
    return {
        id: "order:o1",
        chargeType: "ORDER",
        targetId: "o1",
        code: "#PED-000001",
        fulfillment: "DELIVERY",
        channel: "PHONE",
        table: null,
        tableLabel: null,
        customerName: "Ana",
        customerPhone: null,
        status: "READY",
        paymentStatus: "PENDING",
        total: 50,
        paidAmount: 0,
        discountAmount: 0,
        tipAmount: 0,
        remainingAmount: 50,
        openedAt: "2026-12-17T19:00:00-03:00",
        elapsedSeconds: 3600,
        ageMinutes: 60,
        itemsCount: 2,
        orders: [],
        saleId: null,
        orderId: "o1",
        dueDate: null,
        ...partial,
    };
}

describe("matemática do fechamento rápido (espelha o servidor)", () => {
    it("entregou a mais: troco certo e conta quitada", () => {
        const math = settlementMath({ remainingAmount: 64.9, received: 100 });
        expect(math).toMatchObject({
            applied: 64.9,
            due: 64.9,
            change: 35.1,
            shortage: 0,
            remainingAfter: 0,
            fullySettled: true,
        });
    });

    it("entregou a menos sem pedir baixa maior: parcial com restante visível", () => {
        const math = settlementMath({ remainingAmount: 60, received: 25 });
        expect(math).toMatchObject({ applied: 25, shortage: 0, remainingAfter: 35 });
    });

    it("baixa pedida maior que o entregue: faltou, sem virar desconto", () => {
        const math = settlementMath({ remainingAmount: 50, received: 45, applied: 50 });
        expect(math).toMatchObject({ applied: 50, shortage: 5, change: 0, remainingAfter: 0 });
    });

    it("desconto abate o restante, gorjeta soma sem abater a conta", () => {
        const math = settlementMath({
            remainingAmount: 100,
            discount: 5,
            tip: 10,
            received: 120,
            applied: 95,
        });
        expect(math).toMatchObject({ due: 105, change: 15, remainingAfter: 0 });
    });

    it("sem entregue informado, assume o devido exato (sem troco)", () => {
        const math = settlementMath({ remainingAmount: 80, discount: 10, tip: 7 });
        expect(math).toMatchObject({ applied: 70, received: 77, change: 0, shortage: 0 });
    });

    it("sinaliza o que o servidor rejeita: desconto/baixa acima do restante e baixa vazia", () => {
        expect(settlementMath({ remainingAmount: 50, discount: 80 }).discountTooBig).toBe(true);
        expect(settlementMath({ remainingAmount: 50, applied: 60, received: 60 }).appliedTooBig).toBe(
            true,
        );
        expect(settlementMath({ remainingAmount: 50, received: 0 }).empty).toBe(true);
        // Só gorjeta não é baixa vazia.
        expect(settlementMath({ remainingAmount: 50, tip: 5, received: 5 }).empty).toBe(false);
    });
});

describe("lista da coluna de contas abertas", () => {
    it("pendente/parcial mais antiga primeiro; paga/cancelada depois; sem duplicar", () => {
        const open = charge({ id: "order:o1", openedAt: "2026-12-17T19:30:00-03:00" });
        const partial = charge({
            id: "table:t1",
            chargeType: "TABLE",
            targetId: "t1",
            paymentStatus: "PARTIALLY_PAID",
            openedAt: "2026-12-17T18:00:00-03:00",
        });
        const paid = charge({
            id: "sale:s1",
            chargeType: "SALE",
            targetId: "s1",
            paymentStatus: "PAID",
            openedAt: "2026-12-17T19:50:00-03:00",
        });
        const cancelled = charge({
            id: "order:o2",
            targetId: "o2",
            paymentStatus: "CANCELLED",
            openedAt: "2026-12-17T19:55:00-03:00",
        });
        const list = mergeCharges([open, partial], [paid, cancelled, open]);
        expect(list.map((entry) => entry.id)).toEqual([
            "table:t1",
            "order:o1",
            "sale:s1",
            "order:o2",
        ]);
    });

    it("tempo aberto anda a partir do openedAt e conta velha destaca", () => {
        const now = new Date("2026-12-17T20:00:00-03:00");
        const entry = charge({ openedAt: "2026-12-17T18:55:00-03:00" });
        expect(elapsedMinutes(entry, now)).toBe(65);
        expect(isStaleCharge(entry, now)).toBe(true);
        expect(isStaleCharge({ ...entry, paymentStatus: "PAID" }, now)).toBe(false);
    });
});

describe("chave de idempotência por tentativa", () => {
    it("retry do mesmo payload reusa; mudou o valor, chave nova; sucesso limpa", () => {
        const attempt = new IdempotencyAttempt();
        const first = attempt.keyFor('{"receivedAmount":50}');
        expect(attempt.keyFor('{"receivedAmount":50}')).toBe(first);
        const changed = attempt.keyFor('{"receivedAmount":60}');
        expect(changed).not.toBe(first);
        attempt.clear();
        expect(attempt.keyFor('{"receivedAmount":60}')).not.toBe(changed);
    });
});
