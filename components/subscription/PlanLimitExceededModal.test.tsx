import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthSession } from "@/lib/auth/types";
import PlanLimitExceededModal from "./PlanLimitExceededModal";

const state = vi.hoisted(() => ({ pathname: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/i18n/provider", () => ({ useT: () => (key: string) => key }));

const session = { membership: { role: "OWNER" }, company: { id: "company" } } as AuthSession;

function firePlanLimit(detail?: string) {
  act(() => { window.dispatchEvent(new CustomEvent("mangora:plan-limit-exceeded", { detail })); });
}

beforeEach(() => {
  state.pathname = "/dashboard";
  vi.spyOn(HTMLDialogElement.prototype, "showModal").mockImplementation(function (this: HTMLDialogElement) { this.setAttribute("open", ""); });
  vi.spyOn(HTMLDialogElement.prototype, "close").mockImplementation(function (this: HTMLDialogElement) { this.removeAttribute("open"); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("plan limit exceeded modal", () => {
  it("stays hidden until the API reports PLAN_LIMIT_EXCEEDED", () => {
    render(<PlanLimitExceededModal session={session} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("explains the restriction with the backend message and links the owner to upgrade", () => {
    render(<PlanLimitExceededModal session={session} />);
    firePlanLimit("Seu plano atual permite até 1 funcionário(s) ativo(s).");
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Seu plano atual permite até 1 funcionário(s) ativo(s).")).toBeTruthy();
    expect(screen.getByText("billing.planLimit.description")).toBeTruthy();
    expect(screen.getByRole("link", { name: /billing\.planLimit\.upgrade/ }).getAttribute("href")).toBe("/assinatura");
    fireEvent.click(screen.getByRole("button", { name: "billing.planLimit.close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("does not offer checkout to employees, only guidance to ask the owner", () => {
    render(<PlanLimitExceededModal session={{ ...session, membership: { ...session.membership, role: "CASHIER" } }} />);
    firePlanLimit();
    expect(screen.getByText("billing.planLimit.description")).toBeTruthy();
    expect(screen.getByText("billing.planLimit.ownerRequired")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("never covers the billing routes where the upgrade happens", () => {
    state.pathname = "/assinatura";
    render(<PlanLimitExceededModal session={session} />);
    firePlanLimit("Limite do plano excedido.");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
