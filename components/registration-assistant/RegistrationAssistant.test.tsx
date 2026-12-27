import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import I18nProvider from "@/i18n/provider";
import registrationAssistant from "@/messages/pt-BR/registration-assistant.json";
import RegistrationAssistant from "./RegistrationAssistant";

const structureMock = vi.fn();
const statusMock = vi.fn(async () => ({ aiEnabled: false, dailyLimit: 300, aiDailyLimit: 60 }));

vi.mock("@/lib/registration-assistant", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/registration-assistant")>();
  return {
    ...original,
    structureRegistration: (...args: unknown[]) => structureMock(...args),
    fetchAssistantStatus: () => statusMock(),
    recognizePhotoText: async () => "###",
  };
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  structureMock.mockReset();
});

function renderAssistant(onApply = vi.fn(() => [] as string[])) {
  render(
    <I18nProvider locale="pt-BR" messages={{ registrationAssistant }}>
      <RegistrationAssistant kind="product" categories={["Pizzas"]} onApply={onApply} />
    </I18nProvider>,
  );
  return onApply;
}

describe("RegistrationAssistant", () => {
  it("recolhido até tocar; texto vira prévia editável com selo confira", async () => {
    structureMock.mockResolvedValue({
      kind: "product",
      entries: [
        {
          fields: { name: "Esfiha de carne", price: 8 },
          fieldMeta: {
            name: { confidence: "high", source: "parser", uncertain: false },
            price: { confidence: "medium", source: "parser", uncertain: true },
          },
          warnings: [{ code: "uncertain_price", field: "price" }],
        },
      ],
      warnings: [],
      ai: { enabled: false, used: false },
      usage: { limit: 300, remainingToday: 299, aiLimit: 60, aiRemainingToday: 60 },
    });
    const onApply = renderAssistant();
    expect(screen.queryByPlaceholderText(/pizza calabresa/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Preencher com assistente/ }));
    fireEvent.change(screen.getByPlaceholderText(/pizza calabresa/), {
      target: { value: "esfiha de carne 8" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preencher campos" }));

    await waitFor(() => expect(screen.getByText("Confira antes de aplicar")).toBeTruthy());
    expect(screen.getByText("confira")).toBeTruthy();
    expect(screen.getByText(/Preço incerto/)).toBeTruthy();

    const priceInput = screen.getByDisplayValue("8");
    fireEvent.change(priceInput, { target: { value: "8,50" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar no formulário" }));
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Esfiha de carne", price: 8.5 }),
    );
    await waitFor(() =>
      expect(screen.getByText(/Campos preenchidos/)).toBeTruthy(),
    );
  });

  it("descartar volta sem aplicar nada", async () => {
    structureMock.mockResolvedValue({
      kind: "product",
      entries: [
        {
          fields: { name: "Pizza mussarela", price: 44.9 },
          fieldMeta: {},
          warnings: [],
        },
      ],
      warnings: [],
      ai: { enabled: false, used: false },
      usage: { limit: 300, remainingToday: 299, aiLimit: 60, aiRemainingToday: 60 },
    });
    const onApply = renderAssistant();
    fireEvent.click(screen.getByRole("button", { name: /Preencher com assistente/ }));
    fireEvent.change(screen.getByPlaceholderText(/pizza calabresa/), {
      target: { value: "pizza mussarela 44,90" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preencher campos" }));
    await waitFor(() => expect(screen.getByText("Confira antes de aplicar")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText(/pizza calabresa/)).toBeTruthy();
  });
});
