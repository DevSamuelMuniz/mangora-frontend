import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthSession } from "@/lib/auth/types";
import RestaurantOperationTabs from "./RestaurantOperationTabs";

const mocks = vi.hoisted(() => ({ path: "/pedidos", settings: undefined as undefined | { presetSegment: string; modules: Record<string, boolean> } }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.path }));
vi.mock("next/link", () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock("@/i18n/provider", () => ({ useT: () => (key: string) => key, useLocale: () => "pt-BR" }));
vi.mock("@/features/settings/hooks/useSettings", () => ({ useCompanySettings: () => ({ data: mocks.settings }) }));

function session(role: AuthSession["membership"]["role"] = "OWNER", segment = "RESTAURANT"): AuthSession {
  return { membership: { role }, company: { segment } } as AuthSession;
}
afterEach(() => { cleanup(); mocks.path = "/pedidos"; mocks.settings = undefined; });

describe("restaurant operation area links", () => {
  it("keeps the current order area selected on a nested route", () => {
    mocks.path = "/mesas";
    render(<RestaurantOperationTabs session={session()} />);
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/pedidos", "/mesas", "/encomendas"]);
    expect(screen.getByRole("link", { name: "navigation.operationTabs.tables" }).getAttribute("aria-current")).toBe("page");
  });
  it("hides disabled modules, using fresh company settings", () => {
    mocks.settings = { presetSegment: "RESTAURANT", modules: { tables: false } };
    render(<RestaurantOperationTabs session={session()} />);
    expect(screen.queryByRole("link", { name: "navigation.operationTabs.tables" })).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });
  it("preserves cash authorization and PDV route", () => {
    mocks.path = "/vendas";
    render(<RestaurantOperationTabs session={session("SELLER")} />);
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/vendas", "/pdv"]);
  });
  it("does not affect other segments or kitchen", () => {
    const { rerender } = render(<RestaurantOperationTabs session={session("OWNER", "MARKET")} />);
    expect(screen.queryByRole("navigation")).toBeNull();
    mocks.path = "/cozinha";
    rerender(<RestaurantOperationTabs session={session()} />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
