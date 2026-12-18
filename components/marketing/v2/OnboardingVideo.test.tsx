import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import OnboardingVideo from "./OnboardingVideo";

afterEach(cleanup);

describe("OnboardingVideo na landing", () => {
  it("mostra o vídeo hospedado no frontend, sem autoplay e sem baixar antes do clique", () => {
    const { container } = render(<OnboardingVideo locale="pt-BR" />);
    const video = container.querySelector("video");
    expect(video).not.toBeNull();
    expect(video?.getAttribute("preload")).toBe("none");
    expect(video?.hasAttribute("autoplay")).toBe(false);
    expect(video?.hasAttribute("controls")).toBe(true);
    expect(video?.getAttribute("poster")).toBe("/videos/mangora-onboarding-v4-poster.jpg");
    expect(container.querySelector("source")?.getAttribute("src")).toBe("/videos/mangora-onboarding-v4.mp4");
  });

  it("afirma só o que é verdade hoje: 7 dias grátis sem cartão e preços dos planos", () => {
    render(<OnboardingVideo locale="pt-BR" />);
    expect(screen.getByText(/7 dias grátis, sem cartão/)).toBeTruthy();
    expect(screen.getByText(/Start R\$ 60\/mês/)).toBeTruthy();
    expect(screen.getByText(/Business R\$ 129\/mês por loja/)).toBeTruthy();
    expect(screen.getByText(/Premium R\$ 249\/mês por loja/)).toBeTruthy();
    expect(screen.queryByText(/integração com WhatsApp/i)).toBeNull();
  });
});
