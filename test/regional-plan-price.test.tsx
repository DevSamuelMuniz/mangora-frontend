import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import RegionalPlanPrice from "@/components/marketing/RegionalPlanPrice";
import { formatCatalogPrice } from "@/lib/plans";

vi.mock("@/lib/api/client", () => ({ apiRequest: () => new Promise(() => undefined) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }), usePathname: () => "/" }));

afterEach(cleanup);

function renderPrice(props: React.ComponentProps<typeof RegionalPlanPrice>) {
  return render(<I18nProvider locale="pt-BR" messages={{ landing: { campaign: { pricePeriod: "por {months} meses", regular: "Depois, {price}/mês", unavailable: "indisponível" } } }}><RegionalPlanPrice {...props} /></I18nProvider>);
}

describe("preço visível do catálogo na landing", () => {
  it("formata os preços confirmados em BRL", () => {
    expect(formatCatalogPrice(0)).toMatch(/R\$\s?0/);
    expect(formatCatalogPrice(6000)).toMatch(/R\$\s?60/);
    expect(formatCatalogPrice(12900)).toMatch(/R\$\s?129/);
    expect(formatCatalogPrice(24900)).toMatch(/R\$\s?249/);
  });

  it("mostra o preço do catálogo enquanto a API regional não responde", () => {
    renderPrice({ planCode: "START", fallback: formatCatalogPrice(6000), fallbackAmountCents: 6000 });
    expect(screen.getByText(/R\$\s?60/)).toBeTruthy();
    expect(screen.queryByText(/consulte/i)).toBeNull();
  });

  it("fora de campanha mostra o sufixo /mês por loja uma vez", () => {
    const { container } = renderPrice({ planCode: "START", fallback: formatCatalogPrice(6000), fallbackAmountCents: 6000, monthSuffix: "/mês por loja" });
    expect(container.textContent).toMatch(/R\$\s?60\s*\/mês por loja/);
  });

  it("em campanha não duplica o sufixo ao lado do preço regular", () => {
    const { container } = renderPrice({ planCode: "START", fallback: formatCatalogPrice(6000), fallbackAmountCents: 6000, promotion: { percent: 25, months: 3 }, monthSuffix: "/mês por loja" });
    expect(container.textContent).not.toContain("/mês /mês");
    expect(container.querySelector(".lp2-plan__month")).toBeNull();
  });

  it("em campanha sem resposta da API, mostra o desconto do catálogo e o preço posterior uma vez", () => {
    const { container } = renderPrice({ planCode: "BUSINESS", fallback: formatCatalogPrice(12900), fallbackAmountCents: 12900, promotion: { percent: 25, months: 3 } });
    expect(container.textContent?.match(/R\$\s?129/g)).toHaveLength(1);
    expect(screen.getByText(/Depois, R\$\s?129/)).toBeTruthy();
    expect(screen.getByText(/R\$\s?96,75/)).toBeTruthy();
    expect(container.textContent).toMatch(/25% OFF/);
    expect(screen.queryByText("indisponível")).toBeNull();
  });
});
