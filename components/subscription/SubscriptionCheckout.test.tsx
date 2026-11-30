import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SubscriptionCheckout from "./SubscriptionCheckout";

const state = vi.hoisted(() => ({ promotion: null as { percent: number; months: number } | null, submit: vi.fn().mockResolvedValue({}) }));
vi.mock("next/link", () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock("@/i18n/provider", () => ({ useI18n: () => ({ locale: "pt-BR" }), useT: () => (key: string) => key }));
vi.mock("@/features/subscription/hooks/useSubscription", () => ({
  useSubscription: () => ({ isLoading: false, data: {
    plan: "FREE", status: "ACTIVE", pendingPlan: null, usage: [], provider: { name: "ASAAS", configured: true },
    plans: [{ id: "BUSINESS", name: "Business", checkoutAmount: 12900, regionalPrice: { provider: "ASAAS", currency: "BRL", amount: 12900, checkoutAvailable: true, promotion: state.promotion } }],
  } }),
  useSubscriptionCheckout: () => ({ isPending: false, mutateAsync: state.submit }),
}));
afterEach(() => { cleanup(); state.promotion = null; state.submit.mockClear(); });

it("does not submit a previously typed coupon once an automatic promotion becomes available", async () => {
  const { rerender } = render(<SubscriptionCheckout planId="BUSINESS" />);
  fireEvent.change(screen.getByLabelText("billing.paymentFlow.coupon"), { target: { value: "COUPON" } });
  state.promotion = { percent: 25, months: 3 };
  rerender(<SubscriptionCheckout planId="BUSINESS" />);
  expect((screen.getByLabelText("billing.paymentFlow.coupon") as HTMLInputElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "billing.checkoutPage.continue" }));
  await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(1));
  expect(state.submit.mock.calls[0][0]).toMatchObject({ targetPlan: "BUSINESS", couponCode: undefined });
});
