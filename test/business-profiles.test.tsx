import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import I18nProvider from "@/i18n/provider";
import navigation from "@/messages/pt-BR/navigation.json";
import dashboard from "@/messages/pt-BR/dashboard.json";
import BusinessProfileProvider from "@/components/dashboard/BusinessProfileProvider";
import BusinessProfileSelector from "@/components/dashboard/BusinessProfileSelector";
import QuickActions from "@/components/dashboard/QuickActions";
import Sidebar from "@/components/dashboard/Sidebar";
import { getBusinessProfile } from "@/lib/business-profiles";
import type { AuthSession } from "@/lib/auth/types";

const state = vi.hoisted(() => ({ company: { id: "unit-1", segment: "MARKET" }, fail: false, refresh: vi.fn(), api: vi.fn(), path: "/dashboard" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }), usePathname: () => state.path }));
vi.mock("@/components/brand/BrandLogo", () => ({ default: () => <span>Mangora</span> }));
vi.mock("@/features/units/hooks/useUnits", () => ({ useUnitGroup: () => ({ data: { units: [] } }), useSwitchCompany: () => ({}) }));
vi.mock("@/lib/api/client", () => ({ apiRequest: (...args: unknown[]) => state.api(...args) }));
const base = { user: { id: "user-1", email: "operator@example.test" }, membership: { role: "OWNER" }, company: { id: "unit-1", segment: "MARKET" } } as AuthSession;

function mount(session = base, sidebar = false, simpleMode = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><I18nProvider locale="pt-BR" messages={{ navigation, dashboard }}><BusinessProfileProvider session={session}>{sidebar ? <Sidebar open onClose={() => {}} session={session} simpleMode={simpleMode} /> : <BusinessProfileSelector />}<QuickActions /></BusinessProfileProvider></I18nProvider></QueryClientProvider>);
  return client;
}
beforeEach(() => {
  state.company = { id: "unit-1", segment: "MARKET" }; state.fail = false; state.path = "/dashboard";
  window.localStorage.clear();
  state.api.mockImplementation(async (_path: string, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      if (state.fail) throw new Error("Offline");
      state.company = { ...state.company, ...JSON.parse(String(init.body)) };
    }
    return { ...state.company };
  });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("business profiles", () => {
  it("falls back safely for unknown segments and recommends perishables for markets", () => {
    expect(getBusinessProfile("UNKNOWN")).toEqual(getBusinessProfile("OTHER"));
    expect(getBusinessProfile("MARKET").modules).toContain("batches");
    expect(getBusinessProfile("CLOTHING").modules).not.toContain("batches");
  });
  it("saves to the company and updates shared dashboard shortcuts", async () => {
    mount();
    await waitFor(() => expect(screen.getByRole("combobox").getAttribute("disabled")).toBeNull());
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "SALON" } });
    await screen.findByText("Segmento salvo para esta unidade.");
    expect(state.company.segment).toBe("SALON");
    expect(screen.getByRole("link", { name: "Serviços" }).getAttribute("href")).toBe("/servicos");
    expect(screen.queryByRole("link", { name: "Lotes & custo" })).toBeNull();
    expect(state.refresh).toHaveBeenCalled();
  });
  it("keeps the saved profile and shortcuts on a failed save", async () => {
    state.fail = true; mount();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "CLOTHING" } });
    await screen.findByText(/Não foi possível salvar/);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("MARKET");
    expect(screen.getByRole("link", { name: "Lotes & custo" })).toBeTruthy();
    expect(state.refresh).not.toHaveBeenCalled();
  });
  it("makes the company profile read-only for cashiers and filters restricted shortcuts", () => {
    mount({ ...base, membership: { ...base.membership, role: "CASHIER" } });
    expect((screen.getByRole("combobox") as HTMLSelectElement).disabled).toBe(true);
    expect(screen.queryByRole("link", { name: "Lotes & custo" })).toBeNull();
    expect(screen.getByRole("link", { name: "Estoque" })).toBeTruthy();
  });
  it("can reveal all modules and restores tailored navigation", async () => {
    mount(base, true);
    fireEvent.click(screen.getByRole("button", { name: "Catálogo" }));
    expect(screen.queryByRole("link", { name: "Serviços" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar todos os módulos" }));
    expect(screen.getByRole("link", { name: "Serviços" })).toBeTruthy();
    expect(window.localStorage.getItem("mangora-all-modules:unit-1:user-1")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Usar menus do segmento" }));
    expect(screen.queryByRole("link", { name: "Serviços" })).toBeNull();
  });
  it("show-all reveals advanced modules even in simple mode", () => {
    mount(base, true, true);
    expect(screen.queryByRole("link", { name: "Serviços" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar todos os módulos" }));
    expect(screen.getByRole("link", { name: "Serviços" })).toBeTruthy();
  });
  it("show-all never reveals management modules to a cashier", () => {
    mount({ ...base, membership: { ...base.membership, role: "CASHIER" } }, true);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar todos os módulos" }));
    fireEvent.click(screen.getByRole("button", { name: "Catálogo" }));
    expect(screen.queryByRole("link", { name: "Serviços" })).toBeNull();
  });
  it("does not leak profile or show-all preferences across units", () => {
    window.localStorage.setItem("mangora-all-modules:unit-1:user-1", "true");
    mount({ ...base, company: { ...base.company, id: "unit-2", segment: "CLOTHING" } });
    expect(screen.getByRole("button", { name: "Mostrar todos os módulos" })).toBeTruthy();
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("CLOTHING");
  });
  it("keeps the active module navigable outside the recommended profile", () => {
    state.path = "/servicos"; mount(base, true);
    expect(screen.getByRole("link", { name: "Serviços" })).toBeTruthy();
  });
});
