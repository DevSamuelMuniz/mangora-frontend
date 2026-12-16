import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SegmentPicker from "./SegmentPicker";

afterEach(() => cleanup());

describe("SegmentPicker", () => {
  it("mostra os cinco negócios e avisa a escolha", () => {
    const onChange = vi.fn();
    render(<SegmentPicker value={null} onChange={onChange} />);
    for (const label of ["Restaurante e delivery", "Salão e barbearia", "Assistência técnica", "Loja e moda", "Mercado e varejo"]) {
      expect(screen.getByRole("radio", { name: new RegExp(label) })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("radio", { name: /Salão e barbearia/ }));
    expect(onChange).toHaveBeenCalledWith("BEAUTY");
  });

  it("prévia mostra menu e ação principal do segmento escolhido", () => {
    render(<SegmentPicker value="RESTAURANT" onChange={() => undefined} />);
    expect(screen.getByText(/Prévia/)).toBeTruthy();
    expect(screen.getByText("Cardápio")).toBeTruthy();
    expect(screen.getByText("Novo pedido")).toBeTruthy();
    expect(screen.queryByText("Profissionais")).toBeNull();
  });
});
