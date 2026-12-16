import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SubscriptionManagement from "./SubscriptionManagement";

vi.mock("next/link", () => ({ default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a> }));
vi.mock("@/i18n/provider", () => ({ useI18n: () => ({ locale: "pt-BR" }), useT: () => (key: string) => key, useFormatters: () => ({ formatDateTime: (v: string) => v }) }));
const plan = (id: string, name: string, formatted: string) => ({ id, name, price: null, ownerLimit: null, employeeLimit: null, unitLimit: null, regionalPrice: { formatted, currency: "BRL", amount: 0, provider: "ASAAS", checkoutAvailable: true, promotion: { percent: 25, months: 3 } } });
vi.mock("@/features/subscription/hooks/useSubscription", () => ({
  useSubscription: () => ({ isPending: false, data: {
    plan: "FREE", planName: "Free", status: "TRIAL", price: 0, pendingPlan: null, usage: [], trialExpired: false, trialDaysRemaining: 5,
    provider: { name: "ASAAS", configured: true, subscriptionConnected: false }, market: { currency: "BRL" },
    contract: {}, history: [],
    plans: [plan("FREE", "Free", "R$ 0"), plan("START", "Start", "R$ 45"), plan("BUSINESS", "Business", "R$ 96,75"), plan("PREMIUM", "Premium", "R$ 186,75"), plan("ENTERPRISE", "Enterprise", "Sob consulta")],
  } }),
  useSubscriptionRequest: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useCancelSubscription: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useReactivateSubscription: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
afterEach(cleanup);

it("shows the new plan rule without Free, with Start highlighted and full general features", () => {
  render(<SubscriptionManagement />);
  expect(screen.queryByRole("heading", { name: "Free" })).toBeNull();
  expect(screen.getByText("billing.plan.startFree")).toBeTruthy();
  expect(screen.getAllByText("billing.plan.trialTerms")).toHaveLength(3);
  expect(screen.getAllByText("billing.plan.promotion")).toHaveLength(3);
  expect(screen.getAllByText("PDV e vendas no balcão, com caixa do dia")).toHaveLength(4);
  expect(screen.getAllByText("Salão: serviços e profissionais; assistência: peças e técnicos")).toHaveLength(4);
  expect(screen.getAllByRole("link", { name: "billing.paymentFlow.choose" })[0].getAttribute("href")).toBe("/assinatura/checkout/start");
});
