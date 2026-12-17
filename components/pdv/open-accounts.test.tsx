vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import I18nProvider from "@/i18n/provider";
import pdv from "@/messages/pt-BR/pdv.json";
import { ToastProvider } from "@/components/ui/toast";
import type { PosCharge, PosChargeDetail } from "@/types/pos-settlement";
import { jsonResponse } from "@/test/query-helpers";
import OpenAccountsRail from "./OpenAccountsRail";
import SettleDialog from "./SettleDialog";

function charge(partial: Partial<PosCharge> = {}): PosCharge {
    return {
        id: "table:t1",
        chargeType: "TABLE",
        targetId: "t1",
        code: "6",
        fulfillment: "ON_SITE",
        channel: "COUNTER",
        table: { id: "t1", name: "6" },
        tableLabel: "6",
        customerName: "Família Silva",
        customerPhone: null,
        status: "OPEN",
        paymentStatus: "PARTIALLY_PAID",
        total: 100,
        paidAmount: 40,
        discountAmount: 0,
        tipAmount: 0,
        remainingAmount: 60,
        openedAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        elapsedSeconds: 1800,
        ageMinutes: 30,
        itemsCount: 3,
        orders: [],
        saleId: null,
        orderId: null,
        dueDate: null,
        ...partial,
    };
}

function detail(partial: Partial<PosChargeDetail> = {}): PosChargeDetail {
    return {
        ...charge(),
        items: [
            {
                id: "i1",
                productId: "p1",
                productName: "Pizza grande",
                quantity: 1,
                unitPrice: 100,
                subtotal: 100,
                composition: null,
            },
        ],
        settlements: [
            {
                id: "st0",
                kind: "PAYMENT",
                chargeType: "TABLE",
                tableId: "t1",
                orderId: null,
                saleId: null,
                idempotencyKey: "uuid-anterior",
                reversalOfId: null,
                correctsSettlementId: null,
                paymentMethod: "PIX",
                appliedAmount: 40,
                discountAmount: 0,
                tipAmount: 0,
                receivedAmount: 40,
                keptAmount: 40,
                changeAmount: 0,
                differenceAmount: 0,
                shortageAmount: 0,
                remainingBefore: 100,
                remainingAfter: 60,
                note: null,
                complaint: null,
                reason: null,
                createdByUserId: "u1",
                createdByName: "Samuel",
                createdAt: new Date().toISOString(),
                allocations: [],
            },
        ],
        ...partial,
    };
}

function Providers({ children }: { children: React.ReactNode }) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return (
        <QueryClientProvider client={queryClient}>
            <I18nProvider locale="pt-BR" messages={{ pdv }}>
                <ToastProvider>{children}</ToastProvider>
            </I18nProvider>
        </QueryClientProvider>
    );
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe("OpenAccountsRail", () => {
    it("mostra status, restante e tempo; filtro e clique funcionam", () => {
        const onSelect = vi.fn();
        const onFilterChange = vi.fn();
        render(
            <Providers>
                <OpenAccountsRail
                    charges={[
                        charge(),
                        charge({
                            id: "sale:s1",
                            chargeType: "SALE",
                            targetId: "s1",
                            code: "#000012",
                            fulfillment: "COUNTER",
                            table: null,
                            tableLabel: null,
                            paymentStatus: "PAID",
                            paidAmount: 100,
                            remainingAmount: 0,
                        }),
                    ]}
                    openCount={1}
                    openTotal={60}
                    filter="ALL"
                    onFilterChange={onFilterChange}
                    loading={false}
                    error={null}
                    onRetry={vi.fn()}
                    selectedId={null}
                    onSelect={onSelect}
                />
            </Providers>,
        );
        expect(screen.getByText("Mesa 6")).toBeTruthy();
        expect(screen.getByText("Parcial")).toBeTruthy();
        expect(screen.getByText("Pago")).toBeTruthy();
        expect(screen.getAllByText(/há 30 min/).length).toBeGreaterThan(0);
        fireEvent.click(screen.getByRole("button", { name: "Canceladas" }));
        expect(onFilterChange).toHaveBeenCalledWith("CANCELLED");
        fireEvent.click(screen.getByText("Mesa 6"));
        expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "table:t1" }));
    });

    it("erro de carga aparece com tentar de novo, sem fingir lista vazia", () => {
        const onRetry = vi.fn();
        render(
            <Providers>
                <OpenAccountsRail
                    charges={[]}
                    openCount={0}
                    openTotal={0}
                    filter="OPEN"
                    onFilterChange={vi.fn()}
                    loading={false}
                    error="Não foi possível conectar ao servidor."
                    onRetry={onRetry}
                    selectedId={null}
                    onSelect={vi.fn()}
                />
            </Providers>,
        );
        expect(screen.getByRole("alert").textContent).toContain("Não foi possível conectar");
        expect(screen.queryByText("Nenhuma conta aberta.")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
        expect(onRetry).toHaveBeenCalled();
    });
});

describe("SettleDialog", () => {
    function mockApi(payment: (body: Record<string, unknown>) => Response) {
        const bodies: Record<string, unknown>[] = [];
        vi.stubGlobal(
            "fetch",
            vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (init?.method === "POST" && url.endsWith("/payments")) {
                    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
                    bodies.push(body);
                    return payment(body);
                }
                if (url.endsWith("/pos-settlements/charges/TABLE/t1")) return jsonResponse(detail());
                return jsonResponse([]);
            }),
        );
        return bodies;
    }

    function renderDialog(canManage = true) {
        return render(
            <Providers>
                <SettleDialog
                    charge={charge()}
                    canManage={canManage}
                    maximumDiscountPercent={10}
                    correctsSettlementId={null}
                    onLaunchCorrection={vi.fn()}
                    onClose={vi.fn()}
                />
            </Providers>,
        );
    }

    it("parcial pelo entregue: manda received sem applied e mostra o restante do servidor", async () => {
        const bodies = mockApi(() =>
            jsonResponse(
                {
                    settlement: { id: "st1", keptAmount: 25, remainingAfter: 35 },
                    charge: null,
                    convertedSaleIds: [],
                    idempotentReplay: false,
                },
                201,
            ),
        );
        renderDialog();
        await screen.findByText(/Pizza grande/);
        expect(screen.getByText(/Samuel/)).toBeTruthy();
        fireEvent.change(screen.getByLabelText("Entregou"), { target: { value: "25" } });
        fireEvent.click(screen.getByRole("button", { name: /Registrar baixa/ }));
        await waitFor(() => expect(screen.getAllByText(/restam R\$ 35,00/).length).toBeGreaterThan(0));
        expect(bodies).toHaveLength(1);
        expect(bodies[0]).toMatchObject({ paymentMethod: "PIX", receivedAmount: 25 });
        expect(bodies[0]).not.toHaveProperty("appliedAmount");
        expect(String(bodies[0].idempotencyKey)).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
        );
    });

    it("faltou: gestor aceita explicitamente e o corpo leva acceptShortage", async () => {
        const bodies = mockApi(() =>
            jsonResponse(
                {
                    settlement: { id: "st1", keptAmount: 45, remainingAfter: 0 },
                    charge: null,
                    convertedSaleIds: ["sale1"],
                    idempotentReplay: false,
                },
                201,
            ),
        );
        renderDialog(true);
        await screen.findByText(/Pizza grande/);
        fireEvent.change(screen.getByLabelText("Baixa agora"), { target: { value: "60" } });
        fireEvent.change(screen.getByLabelText("Entregou"), { target: { value: "45" } });
        const submit = screen.getByRole("button", { name: /Fechar faltando/ });
        expect((submit as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(screen.getByRole("checkbox"));
        expect((submit as HTMLButtonElement).disabled).toBe(false);
        fireEvent.click(submit);
        await waitFor(() => expect(screen.getAllByText(/quitada/).length).toBeGreaterThan(0));
        expect(bodies[0]).toMatchObject({
            appliedAmount: 60,
            receivedAmount: 45,
            acceptShortage: true,
        });
    });

    it("erro 403 do servidor aparece na tela e nada é dado como fechado", async () => {
        mockApi(() =>
            jsonResponse(
                { message: "Desconto acima de 10% da conta exige dono, admin ou gerente." },
                403,
            ),
        );
        renderDialog(false);
        await screen.findByText(/Pizza grande/);
        fireEvent.change(screen.getByLabelText("Desconto (R$)"), { target: { value: "20" } });
        fireEvent.click(screen.getByRole("button", { name: /Fechar conta/ }));
        await waitFor(() =>
            expect(screen.getAllByRole("alert").some((node) =>
                node.textContent?.includes("exige dono, admin ou gerente"),
            )).toBe(true),
        );
        expect(screen.queryByText(/quitada/)).toBeNull();
        // Sem gestor, cancelar/estornar/aceitar faltou não são oferecidos.
        expect(screen.queryByRole("button", { name: "Cancelar esta conta com motivo" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Estornar" })).toBeNull();
    });
});
