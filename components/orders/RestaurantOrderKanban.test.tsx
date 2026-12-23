import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
afterEach(() => { cleanup(); vi.resetAllMocks(); stubs.refresh.mockResolvedValue({}); stubs.autoPrint.mockResolvedValue(undefined); });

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
  function drag(code: string, stage: string) {
    const card = screen.getByRole("article", { name: code });
    const transfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
    fireEvent.dragStart(card, { dataTransfer: transfer });
    fireEvent.dragOver(screen.getByRole("region", { name: stage }), { dataTransfer: transfer });
    fireEvent.drop(screen.getByRole("region", { name: stage }), { dataTransfer: transfer });
  }

  it("jumps a normal order to ready, persisting each step in order", async () => {
    stubs.orders = [order("NEW")];
    stubs.scheduled = [];
    stubs.orderMove.mockImplementation(async ({ status }) => {
      const result = order(status);
      stubs.orders = [result];
      return result;
    });
    renderBoard();
    drag("PED-1", "Prontos");
    expect(within(screen.getByRole("region", { name: "Prontos" })).getByText("PED-1")).toBeTruthy();
    await waitFor(() => expect(stubs.orderMove.mock.calls.map(([arg]) => arg.status)).toEqual(["PREPARING", "READY"]));
  });

  it("moves immediately, allows other cards and queues another move of the same card", async () => {
    stubs.orders = [order("NEW")];
    stubs.scheduled = [scheduled("QUOTE")];
    let approve!: (o: ScheduledOrder) => void;
    let production!: (o: ScheduledOrder) => void;
    const acceptance = new Promise<ScheduledOrder>(r => { approve = r; });
    const preparation = new Promise<ScheduledOrder>(r => { production = r; });
    stubs.scheduledMove.mockImplementation(({ status }) => {
      if (status === "CONFIRMED") return acceptance.then(result => { stubs.scheduled = [result]; return result; });
      if (status === "IN_PRODUCTION") return preparation.then(result => { stubs.scheduled = [result]; return result; });
      const result = scheduled(status);
      stubs.scheduled = [result];
      return Promise.resolve(result);
    });
    stubs.orderMove.mockImplementation(async ({ status }) => {
      const result = order(status); stubs.orders = [result]; return result;
    });
    // A native printing dialog is not part of the movement queue.
    stubs.autoPrint.mockImplementation(() => new Promise(() => {}));
    renderBoard(true, true, true);
    drag("ENC-1", "Em produ\u00e7\u00e3o");
    expect(within(screen.getByRole("region", { name: "Em produ\u00e7\u00e3o" })).getByText("ENC-1")).toBeTruthy();
    expect(stubs.scheduledMove.mock.calls.map(([arg]) => arg.status)).toEqual(["CONFIRMED"]);
    drag("PED-1", "Prontos");
    drag("ENC-1", "Prontos");
    expect(within(screen.getByRole("region", { name: "Prontos" })).getByText("ENC-1")).toBeTruthy();
    await waitFor(() => expect(stubs.orderMove.mock.calls.map(([arg]) => arg.status)).toEqual(["PREPARING", "READY"]));
    await act(async () => approve(scheduled("CONFIRMED")));
    expect(stubs.scheduledMove.mock.calls.map(([arg]) => arg.status)).toEqual(["CONFIRMED", "IN_PRODUCTION"]);
    await waitFor(() => expect(stubs.autoPrint).toHaveBeenCalledOnce());
    await act(async () => production(scheduled("IN_PRODUCTION")));
    await waitFor(() => expect(stubs.scheduledMove.mock.calls.map(([arg]) => arg.status)).toEqual(["CONFIRMED", "IN_PRODUCTION", "READY"]));
    await waitFor(() => expect(stubs.autoPrint).toHaveBeenCalledOnce());
    expect(stubs.autoPrint).toHaveBeenCalledWith(expect.objectContaining({key:"scheduled:scheduled:confirmed"}), "THERMAL_80");
    expect(within(screen.getByRole("region", { name: "Prontos" })).getByText("ENC-1")).toBeTruthy();
    expect(screen.queryByText(pt.kanban.saving)).toBeNull();
  });

  it("preserves accepted status and prints once when a subsequent step fails", async () => {
    stubs.orders = [];
    stubs.scheduled = [scheduled("QUOTE")];
    stubs.scheduledMove.mockImplementation(async ({status}) => {
      if (status === "IN_PRODUCTION") throw new Error("Falha na producao");
      const result = scheduled(status); stubs.scheduled = [result]; return result;
    });
    renderBoard(true, true, true);
    drag("ENC-1", "Em produ\u00e7\u00e3o");
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Falha na producao"));
    expect(within(screen.getByRole("region", { name: "Aceitos" })).getByText("ENC-1")).toBeTruthy();
    await waitFor(() => expect(stubs.autoPrint).toHaveBeenCalledOnce());
  });

  it("requires receipt confirmation before jumping directly to delivery", async () => {
    stubs.orders = [];
    stubs.scheduled = [scheduled("QUOTE")];
    stubs.scheduledMove.mockImplementation(async ({status}) => {
      const result = scheduled(status); stubs.scheduled = [result]; return result;
    });
    renderBoard();
    drag("ENC-1", "Entregues / conclu\u00eddos");
    expect(stubs.scheduledMove).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirmar entrega" }));
    await waitFor(() => expect(stubs.scheduledMove.mock.calls.map(([arg]) => arg.status)).toEqual(["CONFIRMED", "IN_PRODUCTION", "READY", "DELIVERED"]));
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
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Não foi possível salvar"));
  });
  it("opens the POS instead of creating a payment by dragging a ready normal order", () => {
    stubs.orders = [order("READY")];
    stubs.scheduled = [];
    renderBoard();
    fireEvent.click(screen.getByRole("button", { name: "Concluir / entregar" }));
    expect(screen.getByRole("link", { name: "Abrir PDV" }).getAttribute("href")).toBe("/pdv");
    expect(stubs.orderMove).not.toHaveBeenCalled();
  });
  it("keeps older deliveries visible by default as code-only cards and opens their full details", () => {
    stubs.orders = [{ ...order("COMPLETED"), scheduledAt: "2026-12-01T12:00:00-03:00", completedAt: "2026-12-01T14:00:00-03:00" }];
    stubs.scheduled = [{ ...scheduled("DELIVERED"), scheduledFor: "2026-12-01T12:00:00-03:00", customerPhone: "81900000000", deliveryAddress: "Rua QA", fulfillment: "DELIVERY", items: [{id:"b",description:"Bolo",quantity:2,unitPrice:25,variation:"Chocolate",notes:"Sem castanha"}], notes: "Entregar na portaria" }];
    renderBoard();
    const done = screen.getByRole("region", { name: pt.kanban.stages.completed });
    const card = within(done).getByRole("article", { name: "ENC-1" });
    expect(card.textContent).toBe("ENC-1");
    expect(within(done).getByRole("article", { name: "PED-1" }).textContent).toBe("PED-1");
    fireEvent.click(within(card).getByRole("button", { name: "ENC-1" }));
    const modal = screen.getByRole("dialog", { name: "ENC-1" });
    expect(modal.textContent).toContain("Maria");
    expect(modal.textContent).toContain("81900000000");
    expect(modal.textContent).toContain("Rua QA");
    expect(modal.textContent).toContain("Chocolate");
    expect(modal.textContent).toContain("Sem castanha");
    expect(modal.textContent).toContain("Entregar na portaria");
    expect(within(modal).getByRole("region", { name: pt.form.itemsSection }).textContent).toContain("Bolo");
  });

  it("opens full details when clicking product content in any active card", () => {
    stubs.orders = [order("PREPARING")];
    stubs.scheduled = [];
    renderBoard();
    fireEvent.click(within(screen.getByRole("article", { name: "PED-1" })).getByText("Pizza"));
    const modal = screen.getByRole("dialog", { name: "PED-1" });
    expect(within(modal).getByRole("region", { name: pt.form.itemsSection }).textContent).toContain("Pizza");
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
