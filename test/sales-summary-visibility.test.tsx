import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SalesCatalog from "@/components/sales/SalesCatalog";
import I18nProvider from "@/i18n/provider";
import sales from "@/messages/pt-BR/sales.json";
import common from "@/messages/pt-BR/common.json";
import paymentMethods from "@/messages/pt-BR/paymentMethods.json";
import statuses from "@/messages/pt-BR/statuses.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/printing/scope", () => ({ usePrintScope: () => "" }));
vi.mock("@/components/ui/toast", () => ({ useToast: () => ({}) }));
vi.mock("@/features/sales/hooks/useSales", () => ({
  useSales: () => ({ data: [
    { id: "today", code: "V1", createdAt: "2026-12-14T03:01:00Z", total: 20, status: "COMPLETED", customerName: "Hoje", paymentMethod: "CASH", items: [] },
    { id: "old", code: "V2", createdAt: "2026-12-14T02:59:00Z", total: 9000, status: "COMPLETED", customerName: "Ontem", paymentMethod: "CASH", items: [] },
    { id: "cancelled", code: "V3", createdAt: "2026-12-14T02:59:00Z", total: 10, status: "CANCELLED", customerName: "Cancelada", paymentMethod: "CASH", items: [] },
  ], isLoading: false }),
  useCancelSale: () => ({}), useReturnSaleItems: () => ({}),
}));

afterEach(() => { cleanup(); vi.useRealTimers(); });
function setup(financialHistory?: boolean) {
  vi.useFakeTimers().setSystemTime(new Date("2026-12-14T12:00:00Z"));
  render(<I18nProvider locale="pt-BR" messages={{ sales, common, paymentMethods, statuses }}><SalesCatalog financialHistory={financialHistory} /></I18nProvider>);
}

describe("sales summary visibility", () => {
  it("shows only today's summaries by default, retaining individual sales", () => {
    setup();
    expect(screen.queryByText(sales.summary.totalRevenue)).toBeNull();
    expect(screen.getByText(sales.summary.averageTicketToday).closest("article")?.textContent).toContain("20,00");
    expect(screen.getByText(sales.summary.cancelledToday).closest("article")?.textContent).toContain("0");
    expect(screen.getByText("Ontem")).toBeTruthy();
  });
  it("keeps accumulated summaries for management", () => {
    setup(true);
    expect(screen.getByText(sales.summary.totalRevenue).closest("article")?.textContent).toContain("9.020,00");
    expect(screen.getByText(sales.summary.averageTicket).closest("article")?.textContent).toContain("4.510,00");
  });
});
