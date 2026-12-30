import { afterEach, describe, expect, it, vi } from "vitest";

import PdvPage from "@/app/pdv/page";
import CashRegisterPage from "@/app/(dashboard)/caixa/page";
import CustomersPage from "@/app/(dashboard)/clientes/page";
import OrdersPage from "@/app/(dashboard)/pedidos/page";
import SalesPage from "@/app/(dashboard)/vendas/page";

const fixture = vi.hoisted(() => ({
  company: { id: "store", accessBlocked: false, segment: "RESTAURANT", modules: { pos: true } },
  membership: { role: "OWNER" },
  security: { nextStep: null as string | null },
  user: { id: "user" },
}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => { throw new Error(href); },
}));
vi.mock("@/i18n/server", () => ({ getTranslator: async () => ({ t: (key: string) => key }) }));
vi.mock("@/lib/auth/server", () => ({ getCurrentSession: async () => fixture }));
vi.mock("@/components/pdv/PdvScreen", () => ({ default: () => null }));
vi.mock("@/components/cash-registers/CashRegisterPanel", () => ({ default: () => null }));
vi.mock("@/components/customers/CustomerCatalog", () => ({ default: () => null }));
vi.mock("@/components/customers/CustomerForm", () => ({ default: () => null }));
vi.mock("@/components/orders/OrderCatalog", () => ({ default: () => null }));
vi.mock("@/components/orders/NewOrderForm", () => ({ default: () => null }));
vi.mock("@/components/sales/SalesCatalog", () => ({ default: () => null }));
vi.mock("@/components/sales/NewSaleForm", () => ({ default: () => null }));

afterEach(() => {
  fixture.membership.role = "OWNER";
  fixture.company.modules.pos = true;
  fixture.security.nextStep = null;
});

const newRecord = () => ({ searchParams: Promise.resolve({ acao: "novo" }) });

describe("commercial entry points", () => {
  it("starts the PDV only for an operator in a unit with PDV enabled and security complete", async () => {
    fixture.membership.role = "SELLER";
    await expect(PdvPage()).resolves.toBeTruthy();
    fixture.company.modules.pos = false;
    await expect(PdvPage()).rejects.toThrow("/vendas/visao-geral");
    fixture.company.modules.pos = true;
    fixture.membership.role = "EMPLOYEE";
    await expect(PdvPage()).rejects.toThrow("/vendas/visao-geral");
    fixture.security.nextStep = "mfa";
    await expect(PdvPage()).rejects.toThrow("/seguranca-da-conta");
  });

  it("allows seller sales and customers while keeping the cash register restricted", async () => {
    fixture.membership.role = "SELLER";
    await expect(CashRegisterPage()).rejects.toThrow("/vendas/visao-geral");
    await expect(SalesPage(newRecord())).resolves.toBeTruthy();
    await expect(CustomersPage(newRecord())).resolves.toBeTruthy();
    fixture.membership.role = "CASHIER";
    await expect(CashRegisterPage()).resolves.toBeTruthy();
    await expect(CustomersPage(newRecord())).rejects.toThrow("/clientes");
  });

  it("keeps read-only lists available when a non-operator opens a creation link", async () => {
    fixture.membership.role = "EMPLOYEE";
    await expect(OrdersPage(newRecord())).rejects.toThrow("/pedidos");
    await expect(SalesPage(newRecord())).rejects.toThrow("/vendas");
    const list = { searchParams: Promise.resolve({}) };
    await expect(OrdersPage(list)).resolves.toBeTruthy();
    await expect(SalesPage(list)).resolves.toBeTruthy();
  });
});
