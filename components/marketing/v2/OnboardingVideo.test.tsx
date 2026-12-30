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

  it("deixa o tour opcional e apresenta o assunto em texto", () => {
    const { container } = render(<OnboardingVideo locale="pt-BR" />);
    expect(screen.getByText(/registrar vendas, acompanhar o estoque e consultar o financeiro/)).toBeTruthy();
    expect(screen.getByText("Assistir à apresentação completa")).toBeTruthy();
    expect(container.querySelector("details")?.open).toBe(false);
    expect(screen.queryByText(/R\$|% OFF/)).toBeNull();
  });
});
