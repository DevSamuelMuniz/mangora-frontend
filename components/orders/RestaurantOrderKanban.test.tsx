import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTranslator } from "@/i18n/runtime";
import pt from "@/messages/pt-BR/orders.json";
import common from "@/messages/pt-BR/common.json";
import type { Order } from "@/types/order";
import type { ScheduledOrder } from "@/types/scheduled-order";
import RestaurantOrderKanban from "./RestaurantOrderKanban";

const stubs = vi.hoisted(() => ({ orders: [] as Order[], scheduled: [] as ScheduledOrder[], orderMove: vi.fn(), scheduledMove: vi.fn(), refresh: vi.fn(async () => ({})), autoPrint: vi.fn(async () => undefined) }));
vi.mock("@/i18n/provider", () => ({
  useT: () => createTranslator({ orders: pt, common }),
  useFormatters: () => ({ formatCurrency: (amount: number) => "R$ " + amount.toFixed(2), formatDateTime: () => "22/12/2026 12:00" }),
}));
vi.mock("@/features/orders/hooks/useOrders", () => ({
  useOrders: () => ({ data: stubs.orders, refetch: stubs.refresh, isLoading: false, isFetching: false }),
  useOrderStatus: () => ({ mutateAsync: stubs.orderMove }),
}));
vi.mock("@/features/scheduled-orders/hooks/useScheduledOrders", () => ({
  useScheduledOrderList: (enabled: boolean) => ({ data: enabled ? stubs.scheduled : [], refetch: stubs.refresh, isLoading: false, isFetching: false }),
  useScheduledOrderStatus: () => ({ mutateAsync: stubs.scheduledMove }),
}));
vi.mock("@/components/printing/KitchenTicket", () => ({ useKitchenTicketPrinter: () => ({ autoPrint: stubs.autoPrint, printArea: null }) }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

const order = (status: Order["status"]) => ({ id: "normal", code: "PED-1", customerName: "João", scheduledAt: new Date().toISOString(), createdAt: new Date().toISOString(), fulfillment: "PICKUP", status, total: 40, items: [{ id: "p", productName: "Pizza", quantity: 1, subtotal: 40 }] } as Order);
const scheduled = (status: ScheduledOrder["status"]) => ({ id: "scheduled", code: "ENC-1", customerName: "Maria", scheduledFor: new Date().toISOString(), source: "PUBLIC_LINK", status, total: 50, balanceDue: 40, items: [{ id: "b", description: "Bolo", quantity: 1, unitPrice: 50 }] } as ScheduledOrder);
function renderBoard(canOperate = true, scheduledEnabled = true, autoPrint = false) {
  return render(<QueryClientProvider client={new QueryClient()}><RestaurantOrderKanban scheduledEnabled={scheduledEnabled} posEnabled canOperate={canOperate} printing={{enabled:autoPrint,format:"THERMAL_80",showBalance:false}} onOpenList={vi.fn()}/></QueryClientProvider>);
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("restaurant Kanban interaction", () => {
  it("advances a normal order using the same accessible action as the drag target", async () => {
    stubs.orders = [order("NEW")];
    stubs.scheduled = [scheduled("QUOTE")];
    stubs.orderMove.mockResolvedValue(order("PREPARING"));
    renderBoard();
    expect(within(screen.getByRole("region", { name: "Aceitos" })).getByText("PED-1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar produção" }));
    await waitFor(() => expect(stubs.orderMove).toHaveBeenCalledWith({ id: "normal", status: "PREPARING" }));
    expect(stubs.scheduledMove).not.toHaveBeenCalled();
  });
  it("drops a card only into its valid next column", async () => {
    stubs.orders = [order("NEW")];
    stubs.scheduled = [];
    stubs.orderMove.mockResolvedValue(order("PREPARING"));
    renderBoard();
    const card = screen.getByRole("article", { name: "PED-1" });
    const transfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
    fireEvent.dragStart(card, { dataTransfer: transfer });
    fireEvent.drop(screen.getByRole("region", { name: "Prontos" }), { dataTransfer: transfer });
    expect(stubs.orderMove).not.toHaveBeenCalled();
    fireEvent.dragStart(card, { dataTransfer: transfer });
    fireEvent.dragOver(screen.getByRole("region", { name: "Em produção" }), { dataTransfer: transfer });
    fireEvent.drop(screen.getByRole("region", { name: "Em produção" }), { dataTransfer: transfer });
    await waitFor(() => expect(stubs.orderMove).toHaveBeenCalledOnce());
    expect(stubs.orderMove).toHaveBeenCalledWith({ id: "normal", status: "PREPARING" });
  });

  it("uses the existing kitchen printer when a quote is accepted with auto-print enabled", async () => {
    stubs.orders = [];
    stubs.scheduled = [scheduled("QUOTE")];
    stubs.scheduledMove.mockResolvedValue(scheduled("CONFIRMED"));
    renderBoard(true, true, true);
    fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" }));
    await waitFor(() => expect(stubs.autoPrint).toHaveBeenCalledWith(expect.objectContaining({key:"scheduled:scheduled:confirmed"}), "THERMAL_80"));
  });
  it("requires confirmation before a financial delivery and preserves the UI if the API rejects", async () => {
    stubs.orders = [];
    stubs.scheduled = [scheduled("READY")];
    stubs.scheduledMove.mockRejectedValue(new Error("Não foi possível salvar"));
    renderBoard();
    fireEvent.click(screen.getByRole("button", { name: "Concluir / entregar" }));
    expect(stubs.scheduledMove).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Confirmar entrega" });
    expect(dialog.textContent).toContain("R$ 40.00");
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar entrega" }));
    await waitFor(() => expect(stubs.scheduledMove).toHaveBeenCalledWith({ id: "scheduled", status: "DELIVERED" }));
    await waitFor(() => expect(within(dialog).getByRole("alert").textContent).toContain("Não foi possível salvar"));
  });
  it("opens the POS instead of creating a payment by dragging a ready normal order", () => {
    stubs.orders = [order("READY")];
    stubs.scheduled = [];
    renderBoard();
    fireEvent.click(screen.getByRole("button", { name: "Concluir / entregar" }));
    expect(screen.getByRole("link", { name: "Abrir PDV" }).getAttribute("href")).toBe("/pdv");
    expect(stubs.orderMove).not.toHaveBeenCalled();
  });
  it("hides scheduled cards with the module disabled and hides mutations for read-only roles", () => {
    stubs.orders = [order("NEW")];
    stubs.scheduled = [scheduled("QUOTE")];
    renderBoard(false, false);
    expect(screen.queryByText("ENC-1")).toBeNull();
    expect(screen.queryByRole("button", { name: "Iniciar produção" })).toBeNull();
    expect(screen.getByRole("article", { name: "PED-1" }).getAttribute("draggable")).toBe("false");
  });
});
