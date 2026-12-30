import Link from "next/link";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ConversionTracking from "@/components/marketing/ConversionTracking";

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.mangoraGa;
  delete window.gtag;
});

it("attributes the signup, selected plan and product demo to the active layout", () => {
  document.documentElement.dataset.mangoraGa = "G-TEST";
  const gtag = vi.fn();
  window.gtag = gtag;

  render(
    <>
      <ConversionTracking layout="new-year" />
      <section id="inicio">
        <a href="#por-dentro" data-landing-action="demo_cta_clicked">Demo</a>
      </section>
      <section id="planos">
        <Link href="/cadastro?plan=business" data-plan="business">Business</Link>
      </section>
    </>,
  );

  fireEvent.click(screen.getByRole("link", { name: "Demo" }));
  fireEvent.click(screen.getByRole("link", { name: "Business" }));

  expect(gtag.mock.calls.filter(([, name]) => name !== "plans_viewed")).toEqual([
    ["event", "demo_cta_clicked", { placement: "inicio", layout: "new-year", page: "/", send_to: "G-TEST" }],
    ["event", "signup_cta_clicked", { placement: "planos", layout: "new-year", page: "/", send_to: "G-TEST" }],
    ["event", "plan_selected", { placement: "planos", layout: "new-year", page: "/", plan: "business", send_to: "G-TEST" }],
  ]);
});
