import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Customer } from "@/types/customer";
import CustomerPicker from "./CustomerPicker";

function customer(partial: Partial<Customer> = {}): Customer {
  return {
    id: "c1",
    companyId: "co1",
    type: "INDIVIDUAL",
    name: "Maria Silva",
    tradeName: null,
    document: "12345678901",
    email: "",
    phone: "81999998888",
    active: true,
    postalCode: null,
    street: null,
    number: null,
    district: null,
    city: null,
    state: null,
    notes: null,
    lastPurchaseAt: null,
    totalSpent: null,
    createdAt: "2026-12-17T00:00:00.000Z",
    updatedAt: "2026-12-17T00:00:00.000Z",
    ...partial,
  };
}

afterEach(cleanup);

describe("CustomerPicker inline no PDV", () => {
  it("input apertadinho busca existente e sugere sem modal", () => {
    const onCustomer = vi.fn();
    render(
      <CustomerPicker
        customers={[customer(), customer({ id: "c2", name: "João Souza", document: "98765432100" })]}
        requireCustomer={false}
        customerId=""
        onCustomer={onCustomer}
        onNewCustomer={vi.fn()}
      />,
    );
    const input = screen.getByLabelText("Buscar cliente");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "maria" } });
    const suggestion = screen.getByRole("button", { name: /Maria Silva/ });
    // sugestões sobrepostas: não empurram/espremem o carrinho
    expect(suggestion.parentElement?.className).toContain("absolute");
    fireEvent.click(suggestion);
    expect(onCustomer).toHaveBeenCalledWith("c1");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("novo cliente continua pelo botão que abre o modal", () => {
    const onNewCustomer = vi.fn();
    render(
      <CustomerPicker customers={[]} requireCustomer={false} customerId="" onCustomer={vi.fn()} onNewCustomer={onNewCustomer} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Novo cliente/ }));
    expect(onNewCustomer).toHaveBeenCalledTimes(1);
  });

  it("cliente selecionado aparece no input e pode ser removido", () => {
    const onCustomer = vi.fn();
    render(
      <CustomerPicker customers={[customer()]} requireCustomer={false} customerId="c1" onCustomer={onCustomer} onNewCustomer={vi.fn()} />,
    );
    expect((screen.getByLabelText("Buscar cliente") as HTMLInputElement).value).toBe("Maria Silva");
    fireEvent.click(screen.getByRole("button", { name: "Remover cliente" }));
    expect(onCustomer).toHaveBeenCalledWith("");
  });
});
