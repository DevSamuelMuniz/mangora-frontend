import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PosCharge } from "@/types/pos-settlement";
import { createWrapper, fetchCallsTo, jsonResponse } from "@/test/query-helpers";
import {
    useCancelPosCharge,
    usePayPosCharge,
    usePosCharges,
    useReversePosSettlement,
} from "./usePosSettlements";

const openCharge = {
    id: "table:t1",
    chargeType: "TABLE",
    targetId: "t1",
    code: "6",
    paymentStatus: "PENDING",
    total: 64.9,
    paidAmount: 0,
    remainingAmount: 64.9,
    openedAt: "2026-12-17T19:00:00-03:00",
} as PosCharge;
const paidCharge = { ...openCharge, id: "sale:s1", chargeType: "SALE", targetId: "s1", paymentStatus: "PAID" } as PosCharge;

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
        handler(String(input), init),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

describe("usePosCharges", () => {
    afterEach(() => vi.restoreAllMocks());

    it("sem filtro busca só abertas; pagas só quando o filtro pede", async () => {
        const fetchMock = mockFetch((url) =>
            url.includes("paymentStatus=PAID") ? jsonResponse([paidCharge]) : jsonResponse([openCharge]),
        );
        const { result, rerender } = renderHook(
            ({ filter }: { filter: "OPEN" | "PAID" }) => usePosCharges(filter),
            { wrapper: createWrapper(), initialProps: { filter: "OPEN" } },
        );
        await waitFor(() => expect(result.current.charges).toHaveLength(1));
        expect(fetchCallsTo(fetchMock, "/pos-settlements/charges")).toBeGreaterThan(0);
        expect(fetchCallsTo(fetchMock, "/pos-settlements/charges?paymentStatus=PAID")).toBe(0);
        expect(result.current.openTotal).toBe(64.9);

        rerender({ filter: "PAID" });
        await waitFor(() => expect(result.current.charges[0]?.paymentStatus).toBe("PAID"));
        // O total em aberto continua vindo da lista de abertas.
        expect(result.current.openCharges).toHaveLength(1);
    });
});

describe("mutações da baixa posterior", () => {
    afterEach(() => vi.restoreAllMocks());

    it("paga pela rota da conta com o corpo do contrato e invalida as listas", async () => {
        const bodies: unknown[] = [];
        const fetchMock = mockFetch((url, init) => {
            if (init?.method === "POST") {
                bodies.push(JSON.parse(String(init.body)));
                return jsonResponse(
                    {
                        settlement: { id: "st1", keptAmount: 64.9, remainingAfter: 0 },
                        charge: null,
                        convertedSaleIds: ["sale1"],
                        idempotentReplay: false,
                    },
                    201,
                );
            }
            return jsonResponse([openCharge]);
        });
        const { result } = renderHook(
            () => ({ charges: usePosCharges("OPEN"), pay: usePayPosCharge() }),
            { wrapper: createWrapper() },
        );
        await waitFor(() => expect(result.current.charges.charges).toHaveLength(1));
        const listCalls = fetchCallsTo(fetchMock, "/pos-settlements/charges");

        const response = await result.current.pay.mutateAsync({
            chargeType: "TABLE",
            targetId: "t1",
            idempotencyKey: "uuid-tentativa-1",
            paymentMethod: "CASH",
            receivedAmount: 100,
            tipAmount: 5,
            note: "Pagou no fechamento",
        });

        expect(response.convertedSaleIds).toEqual(["sale1"]);
        expect(fetchMock).toHaveBeenCalledWith(
            "/api/backend/pos-settlements/charges/TABLE/t1/payments",
            expect.objectContaining({ method: "POST" }),
        );
        expect(bodies[0]).toEqual({
            idempotencyKey: "uuid-tentativa-1",
            paymentMethod: "CASH",
            receivedAmount: 100,
            tipAmount: 5,
            note: "Pagou no fechamento",
        });
        await waitFor(() =>
            expect(fetchCallsTo(fetchMock, "/pos-settlements/charges")).toBeGreaterThan(listCalls),
        );
    });

    it("erro do servidor sobe com a mensagem pt-BR, sem fingir sucesso", async () => {
        mockFetch(() =>
            jsonResponse({ message: "Fechar faltando dinheiro exige dono, admin ou gerente." }, 403),
        );
        const { result } = renderHook(() => usePayPosCharge(), { wrapper: createWrapper() });
        await expect(
            result.current.mutateAsync({
                chargeType: "ORDER",
                targetId: "o1",
                idempotencyKey: "uuid-tentativa-2",
                paymentMethod: "CASH",
                receivedAmount: 45,
                appliedAmount: 50,
                acceptShortage: true,
            }),
        ).rejects.toThrow("Fechar faltando dinheiro exige dono, admin ou gerente.");
    });

    it("estorno e cancelamento usam as rotas de gestor com motivo e chave", async () => {
        const calls: { url: string; body: unknown }[] = [];
        mockFetch((url, init) => {
            calls.push({ url, body: JSON.parse(String(init?.body)) });
            return url.includes("/reverse")
                ? jsonResponse({ settlement: { id: "rv1" }, idempotentReplay: false, reopenedCharges: [] })
                : jsonResponse({ charge: openCharge, reversedSettlementIds: [], alreadyCancelled: false });
        });
        const { result } = renderHook(
            () => ({ reverse: useReversePosSettlement(), cancel: useCancelPosCharge() }),
            { wrapper: createWrapper() },
        );
        await result.current.reverse.mutateAsync({
            settlementId: "st1",
            idempotencyKey: "uuid-estorno-1",
            reason: "Valor lançado errado",
        });
        await result.current.cancel.mutateAsync({
            chargeType: "ORDER",
            targetId: "o1",
            idempotencyKey: "uuid-cancelar-1",
            reason: "Cliente desistiu",
        });
        expect(calls).toEqual([
            {
                url: "/api/backend/pos-settlements/st1/reverse",
                body: { idempotencyKey: "uuid-estorno-1", reason: "Valor lançado errado" },
            },
            {
                url: "/api/backend/pos-settlements/charges/ORDER/o1/cancel",
                body: { idempotencyKey: "uuid-cancelar-1", reason: "Cliente desistiu" },
            },
        ]);
    });
});
