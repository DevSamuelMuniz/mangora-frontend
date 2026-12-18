import { fireEvent, render, screen } from "@testing-library/react";
import { Boxes, PackageX } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { FilterChips, MoreActionLink, MoreActions, PageHeader, StatStrip } from "./PageLayout";

describe("PageLayout", () => {
  it("mantém só a ação primária visível e as secundárias no menu Mais ações", () => {
    render(
      <PageHeader eyebrow="Operação" title="Estoque e insumos" subtitle="Saldo por item">
        <a href="/estoque/entrada">Dar entrada</a>
        <MoreActions label="Mais ações">
          <MoreActionLink href="/estoque/inventario" icon={Boxes}>
            Inventário físico
          </MoreActionLink>
          <MoreActionLink href="/estoque/lotes" icon={Boxes}>
            Lotes e validades
          </MoreActionLink>
        </MoreActions>
      </PageHeader>,
    );

    expect(screen.getByRole("heading", { name: "Estoque e insumos" })).toBeTruthy();
    expect(screen.getByText("Mais ações")).toBeTruthy();
    // Secundárias existem (nenhuma função some), mas atrás do menu.
    const inventory = screen.getByText("Inventário físico").closest("a");
    expect(inventory?.getAttribute("href")).toBe("/estoque/inventario");
    expect(screen.getByText("Lotes e validades").closest("a")?.getAttribute("href")).toBe("/estoque/lotes");
  });

  it("métrica clicável filtra a lista e marca o estado ativo", () => {
    const onClick = vi.fn();
    render(
      <StatStrip
        items={[
          { icon: Boxes, label: "Unidades", value: "120" },
          { icon: PackageX, label: "Sem estoque", value: "3", onClick, active: true },
        ]}
      />,
    );

    const button = screen.getByRole("button", { name: /Sem estoque/ });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("chips de filtro trocam a situação com um toque", () => {
    const onChange = vi.fn();
    render(
      <FilterChips
        label="Situação"
        value="all"
        onChange={onChange}
        options={[
          { value: "all", label: "Todos", count: 10 },
          { value: "low", label: "Estoque baixo", count: 2 },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Estoque baixo/ }));
    expect(onChange).toHaveBeenCalledWith("low");
  });
});
