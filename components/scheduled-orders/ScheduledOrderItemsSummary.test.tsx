import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import scheduledOrders from "@/messages/pt-BR/scheduled-orders.json";
import ScheduledOrderItemsSummary from "./ScheduledOrderItemsSummary";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);

describe("ScheduledOrderItemsSummary", () => {
  it("destaca quantidades, itens, variações, observações e valores", () => {
    render(<I18nProvider locale="pt-BR" messages={{ scheduledOrders }}><ScheduledOrderItemsSummary items={[
      { id: "1", description: "Pizza Mussarela G", quantity: 2, unitPrice: 39.9, variation: "Borda recheada", notes: "Sem cebola" },
      { id: "2", description: "Coca-Cola 2L", quantity: 1, unitPrice: 14.9 },
    ]} /></I18nProvider>);
    expect(screen.getByRole("heading", { name: "Itens do pedido" })).toBeTruthy();
    expect(screen.getByText("3 un.")).toBeTruthy();
    expect(screen.getByText("2×")).toBeTruthy();
    expect(screen.getByText("Pizza Mussarela G")).toBeTruthy();
    expect(screen.getByText("Borda recheada")).toBeTruthy();
    expect(screen.getByText(/Sem cebola/)).toBeTruthy();
    expect(screen.getByText(/79,80/)).toBeTruthy();
  });
  it("explica quando um pedido personalizado não tem itens detalhados", () => {
    render(<I18nProvider locale="pt-BR" messages={{ scheduledOrders }}><ScheduledOrderItemsSummary items={[]} /></I18nProvider>);
    expect(screen.getByText(/Nenhum item detalhado/)).toBeTruthy();
  });
});
