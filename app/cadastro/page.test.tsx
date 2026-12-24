import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CadastroPage from "./page";

const apiRequest = vi.hoisted(() => vi.fn());
const track = vi.hoisted(() => vi.fn());

vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/i18n/provider", () => ({ useT: () => (key: string, params?: Record<string, string>) => params ? `${key}:${Object.values(params).join(",")}` : key }));
vi.mock("@/lib/regional/use-preferred-country", () => ({ usePreferredCountry: () => ["BR", vi.fn()] }));
vi.mock("@/components/auth/AuthVisualPanel", () => ({ default: () => null }));
vi.mock("@/components/brand/BrandLogo", () => ({ default: () => null }));
vi.mock("@/lib/api/client", () => ({ apiRequest }));
vi.mock("@/lib/analytics", () => ({ track, setUserProperties: vi.fn() }));

afterEach(() => { cleanup(); vi.clearAllMocks(); window.history.replaceState(null, "", "/cadastro"); });

function fillAccountStep() {
  fireEvent.change(screen.getByLabelText("publicPages.register.nameLabel"), { target: { value: "Samuel Muniz" } });
  fireEvent.change(screen.getByLabelText("publicPages.register.emailLabel"), { target: { value: "Samuel@Empresa.com" } });
  fireEvent.change(screen.getByLabelText("publicPages.register.passwordLabel"), { target: { value: "Senha123" } });
  fireEvent.change(screen.getByLabelText("publicPages.register.passwordConfirmationLabel"), { target: { value: "Senha123" } });
}

describe("cadastro em duas etapas", () => {
  it("starts with only the account fields and the password checklist", () => {
    render(<CadastroPage />);
    expect(screen.getByLabelText("publicPages.register.nameLabel")).toBeTruthy();
    expect(screen.queryByLabelText("publicPages.register.companyLabel")).toBeNull();
    expect(screen.getByText("publicPages.register.passwordCheckLength")).toBeTruthy();
    expect(screen.getByText("publicPages.register.passwordCheckNumber")).toBeTruthy();
  });

  it("blocks advancing with a mismatched password and keeps signup_started", () => {
    render(<CadastroPage />);
    fillAccountStep();
    fireEvent.change(screen.getByLabelText("publicPages.register.passwordConfirmationLabel"), { target: { value: "Outra123" } });
    fireEvent.click(screen.getByRole("button", { name: /publicPages\.register\.continueStep/ }));
    expect(screen.getByRole("alert").textContent).toContain("publicPages.register.passwordMismatch");
    expect(screen.queryByLabelText("publicPages.register.companyLabel")).toBeNull();
    expect(track).toHaveBeenCalledWith("signup_started");
  });

  it("advances to the company step, hides the coupon until requested and submits the same payload", async () => {
    apiRequest.mockResolvedValue({ security: { nextStep: null } });
    render(<CadastroPage />);
    fillAccountStep();
    fireEvent.click(screen.getByRole("button", { name: /publicPages\.register\.continueStep/ }));
    expect(screen.getByLabelText("publicPages.register.companyLabel")).toBeTruthy();
    expect(screen.queryByLabelText("publicPages.register.couponLabel")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /publicPages\.register\.couponToggle/ }));
    fireEvent.change(screen.getByLabelText("publicPages.register.couponLabel"), { target: { value: "bemvindo" } });
    fireEvent.change(screen.getByLabelText("publicPages.register.companyLabel"), { target: { value: "Loja da Esquina" } });
    fireEvent.click(screen.getByRole("radio", { name: /Mercado e varejo/ }));
    expect(screen.getByText(/Prévia/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("publicPages.register.phoneLabel"), { target: { value: "(81) 99999-9999" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /publicPages\.register\.submit/ }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    const [path, options] = apiRequest.mock.calls[0];
    expect(path).toBe("/auth/register");
    expect(JSON.parse(options.body)).toEqual({
      name: "Samuel Muniz",
      companyName: "Loja da Esquina",
      segment: "MARKET",
      phone: "(81) 99999-9999",
      email: "samuel@empresa.com",
      password: "Senha123",
      couponCode: "BEMVINDO",
      acceptedTerms: true,
      country: "BR",
    });
    expect(track).toHaveBeenCalledWith("signup_completed");
  });

  it("preserva o plano escolhido na landing, mostra e envia no cadastro", async () => {
    apiRequest.mockResolvedValue({ security: { nextStep: null } });
    window.history.replaceState(null, "", "/cadastro?plan=business");
    render(<CadastroPage />);
    expect(await screen.findByText("publicPages.register.selectedPlan:Business")).toBeTruthy();
    fillAccountStep();
    fireEvent.click(screen.getByRole("button", { name: /publicPages\.register\.continueStep/ }));
    fireEvent.change(screen.getByLabelText("publicPages.register.companyLabel"), { target: { value: "Loja da Esquina" } });
    fireEvent.click(screen.getByRole("radio", { name: /Mercado e varejo/ }));
    fireEvent.change(screen.getByLabelText("publicPages.register.phoneLabel"), { target: { value: "(81) 99999-9999" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /publicPages\.register\.submit/ }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    expect(JSON.parse(apiRequest.mock.calls[0][1].body).plan).toBe("BUSINESS");
  });

  it("ignora plano fora da oferta na URL", async () => {
    window.history.replaceState(null, "", "/cadastro?plan=free");
    render(<CadastroPage />);
    await waitFor(() => expect(screen.queryByText(/selectedPlan/)).toBeNull());
  });
});
