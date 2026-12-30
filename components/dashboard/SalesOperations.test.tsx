import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AuthSession, MembershipRole } from "@/lib/auth/types";
import { createWrapper, jsonResponse } from "@/test/query-helpers";
import SalesOperations from "./SalesOperations";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ useToast: () => toast }));
vi.mock("@/i18n/provider", () => ({
  useT: () => (key: string) => key,
  useLocale: () => "pt-BR",
  useFormatters: () => ({ formatNumber: String, formatDateTime: () => "10:00" }),
}));

const company = {
  id: "loja-atual",
  status: "ACTIVE",
  slug: "minha-loja",
  segment: "MARKET",
  subscriptionPlan: "BUSINESS",
  publicOrderConfig: { enabled: true },
} as const;

function stubBackend(overrides: Record<string, unknown> = {}, failed: string[] = []) {
  const responses: Record<string, unknown> = {
    "/companies/current": company,
    "/cash-registers/current": { status: "OPEN", openedAt: "2026-12-29T13:00:00Z" },
    "/orders": ["NEW", "NEW", "PREPARING", "READY", "COMPLETED", "CANCELLED"].map((status) => ({ status })),
    "/scheduled-orders": ["QUOTE", "READY", "DELIVERED", "CANCELLED"].map((status) => ({ status })),
    ...overrides,
  };
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input).replace("/api/backend", "");
    return failed.includes(path) ? jsonResponse({ message: "unavailable" }, 503) : jsonResponse(responses[path]);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderOverview(role: MembershipRole = "OWNER", modules?: AuthSession["company"]["modules"]) {
  return render(<SalesOperations company={{ ...company, subscriptionStatus: "ACTIVE", modules }} role={role} />, { wrapper: createWrapper() });
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("sales overview operations", () => {
  it("displays open cash and active orders and copies the current unit's published URL", async () => {
    const fetchMock = stubBackend();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    renderOverview();

    expect(await screen.findByText("navigation.workspaces.operations.cashOpen")).toBeTruthy();
    const queue = within(screen.getByRole("heading", { name: "navigation.workspaces.operations.orderQueue" }).closest("article")!);
    expect((await queue.findAllByRole("definition")).map((item) => item.textContent)).toEqual(["2", "1", "1"]);
    expect(await screen.findByText("navigation.workspaces.operations.scheduledActive")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "publicOrder.owner.copy" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("publicOrder.owner.copied"));
    expect(writeText).toHaveBeenCalledWith("https://www.mangora.com.br/pedido/minha-loja");
    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain("/api/backend/cash-registers/history");
  });

  it("does not query restricted cash or disabled order modules and hides a locked public channel for the seller", async () => {
    const modules = { orders: false, scheduledOrders: false };
    const fetchMock = stubBackend({ "/companies/current": { ...company, modules, subscriptionPlan: "START" } });
    renderOverview("SELLER", modules);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/backend/companies/current"]);
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("distinguishes a failed cash lookup from a closed register and refuses a different unit's URL", async () => {
    stubBackend({ "/companies/current": { ...company, id: "outra-loja" } }, ["/cash-registers/current"]);
    renderOverview();

    const cash = within(screen.getByRole("heading", { name: "navigation.items.cash" }).closest("article")!);
    expect(await cash.findByText("navigation.workspaces.operations.unavailable")).toBeTruthy();
    expect(cash.queryByText("navigation.workspaces.operations.cashClosed")).toBeNull();
    expect(screen.queryByRole("button", { name: "publicOrder.owner.copy" })).toBeNull();
  });
});
