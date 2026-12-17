import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RestaurantTable } from "@/types/table";
import TablePicker from "./TablePicker";

function table(partial: Partial<RestaurantTable> = {}): RestaurantTable {
  return {
    id: "t3",
    name: "3",
    seats: 4,
    sortOrder: 3,
    active: true,
    status: "FREE",
    openOrders: [],
    openTotal: 0,
    openedAt: null,
    ...partial,
  };
}

const fmt = (value: number) => `R$ ${value.toFixed(2).replace(".", ",")}`;

afterEach(cleanup);

describe("TablePicker no PDV", () => {
  it("mostra número sobre o ícone de mesa e status livre, compacto", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <TablePicker tables={[table()]} selectedId="t3" onSelect={onSelect} formatCurrency={fmt} variant="pdv" />,
    );
    const button = screen.getByRole("button", { name: /Mesa 3 — livre/ });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.textContent).toContain("3");
    expect(button.textContent).toContain("Livre");
    // ícone de mesa desenhado (svg), não só texto
    expect(container.querySelector("svg")).not.toBeNull();
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "t3" }));
  });

  it("mesa ocupada mostra o total aberto", () => {
    render(
      <TablePicker
        tables={[table({ id: "t6", name: "Mesa 6", status: "OCCUPIED", openTotal: 87.5 })]}
        selectedId={null}
        onSelect={vi.fn()}
        formatCurrency={fmt}
        variant="pdv"
      />,
    );
    const button = screen.getByRole("button", { name: /Mesa 6 — ocupada/ });
    expect(button.textContent).toContain("6");
    expect(button.textContent).toContain("R$ 87,50");
  });
});
