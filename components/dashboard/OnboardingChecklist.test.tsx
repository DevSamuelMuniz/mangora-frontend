import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OnboardingChecklist from "./OnboardingChecklist";

vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/i18n/provider", () => ({ useT: () => (key: string, params?: Record<string, string | number>) => (params ? `${key}:${Object.values(params).join("/")}` : key) }));

beforeEach(() => { window.localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("onboarding checklist", () => {
  it("shows the first steps with links to the real routes for a new company", async () => {
    render(<OnboardingChecklist companyId="c1" eligible hasSale={false} hasCustomer={false} />);
    expect(await screen.findByText("dashboard.onboarding.title")).toBeTruthy();
    const links = screen.getAllByRole("link", { name: /dashboard\.onboarding\.go/ }).map((link) => link.getAttribute("href"));
    expect(links).toEqual(["/produtos?acao=novo", "/vendas?acao=novo", "/clientes?acao=novo", "/funcionarios?acao=novo"]);
    expect(screen.getByText("dashboard.onboarding.progress:0/4")).toBeTruthy();
  });

  it("marks sale and customer automatically and persists manual checks and dismissal", async () => {
    render(<OnboardingChecklist companyId="c1" eligible hasSale hasCustomer />);
    expect(await screen.findByText("dashboard.onboarding.progress:2/4")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "dashboard.onboarding.steps.product" }));
    expect(screen.getByText("dashboard.onboarding.progress:3/4")).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem("mangora:onboarding:c1") ?? "{}").done.product).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "dashboard.onboarding.dismiss" }));
    expect(screen.queryByText("dashboard.onboarding.title")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("mangora:onboarding:c1") ?? "{}").dismissed).toBe(true);
  });

  it("stays hidden for established companies and when everything is done", async () => {
    const { rerender } = render(<OnboardingChecklist companyId="c2" eligible={false} hasSale hasCustomer />);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(screen.queryByText("dashboard.onboarding.title")).toBeNull();
    window.localStorage.setItem("mangora:onboarding:c3", JSON.stringify({ dismissed: false, done: { product: true, employee: true } }));
    rerender(<OnboardingChecklist companyId="c3" eligible hasSale hasCustomer />);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(screen.queryByText("dashboard.onboarding.title")).toBeNull();
  });
});
