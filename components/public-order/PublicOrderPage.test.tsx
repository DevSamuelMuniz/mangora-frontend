import { cleanup, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import I18nProvider from "@/i18n/provider";
import publicOrder from "@/messages/pt-BR/public-order.json";
import type { PublicStorePageData } from "@/types/public-order";
import PublicOrderPage from "./PublicOrderPage";
import { getTrackingDestination } from "@/lib/public-order-tracking-destination";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const restaurant: PublicStorePageData = {
  store: { name: "Pizzaria Demo", slug: "pizzaria-demo-teste", segment: "RESTAURANT" },
  config: { enabled: true },
  items: [{ id: "pizza-1", name: "Pizza Mussarela M", price: 39.9, options: [] }],
  addons: [],
};

function renderOrder(data: PublicStorePageData) {
  render(
    <I18nProvider locale="pt-BR" messages={{ publicOrder }}>
      <PublicOrderPage data={data} />
    </I18nProvider>,
  );
}

function advance() {
  fireEvent.click(screen.getByRole("button", { name: /^(Escolher entrega ou detalhes|Informar meus dados|Revisar pedido|Continuar)$/ }));
}

function fillCustomer() {
  fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "Cliente de teste" } });
  fireEvent.change(screen.getByLabelText("Telefone / WhatsApp"), { target: { value: "81900000000" } });
  advance();
}

function mockOrderEndpoint() {
  // Reproduce the deployed API's strict request contract. The server derives
  // needsHumanConversation from the event rather than accepting it from callers.
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const payload = JSON.parse(String(init.body));
    if (Object.hasOwn(payload, "needsHumanConversation")) {
      return Response.json({
        statusCode: 400,
        message: ["property needsHumanConversation should not exist"],
      }, { status: 400 });
    }
    return Response.json({
      code: "MNG-TESTE",
      total: 39.9,
      remaining: 39.9,
      depositAmount: 0,
      status: "QUOTE",
      needsHumanConversation: payload.eventType === "CASAMENTO_PERSONALIZADO",
    }, { status: 201 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("PublicOrderPage — contrato de envio", () => {
  it.each(["PICKUP", "DELIVERY"] as const)("envia pedido de restaurante (%s) sem propriedade rejeitada", async (fulfillment) => {
    const fetchMock = mockOrderEndpoint();
    renderOrder(restaurant);

    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    advance();

    if (fulfillment === "PICKUP") {
      fireEvent.click(screen.getByRole("button", { name: "Retirada na loja" }));
    } else {
      fireEvent.change(screen.getByLabelText("Endereço de entrega"), { target: { value: "Rua Teste, 123" } });
    }
    advance();
    fillCustomer();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido para a loja" }));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/backend/public/stores/pizzaria-demo-teste/orders");
    expect(request.method).toBe("POST");
    const payload = JSON.parse(String(request.body));
    expect(payload).not.toHaveProperty("needsHumanConversation");
    expect(payload).toMatchObject({
      fulfillment,
      address: fulfillment === "DELIVERY" ? "Rua Teste, 123" : null,
      items: [{ itemId: "pizza-1", quantity: 1, unitPrice: 39.9 }],
      eventType: null,
      answers: { eventType: null, guestsCount: null },
    });
    expect(await screen.findByRole("heading", { name: "Pedido enviado!" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Acompanhar pedido" }).getAttribute("href")).toBe("/pedido/acompanhar/MNG-TESTE");
  });

  it("lembra o destino localmente só ao optar e abrir o acompanhamento", async () => {
    mockOrderEndpoint();
    renderOrder({ ...restaurant, store: { ...restaurant.store, address: "Rua da Loja, 10" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    advance();
    fireEvent.change(screen.getByLabelText("Endereço de entrega"), { target: { value: "Rua Cliente, 123" } });
    advance();
    fillCustomer();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido para a loja" }));
    await screen.findByRole("heading", { name: "Pedido enviado!" });
    const optIn = screen.getByRole("checkbox", { name: new RegExp(publicOrder.confirmation.rememberRoute) });
    expect((optIn as HTMLInputElement).checked).toBe(false);
    expect(getTrackingDestination("MNG-TESTE")).toBe("");
    fireEvent.click(optIn);
    expect(getTrackingDestination("MNG-TESTE")).toBe("");
    // Prevent Next's navigation in the fixture but preserve the click handler.
    const link = screen.getByRole("link", { name: "Acompanhar pedido" });
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    expect(getTrackingDestination("MNG-TESTE")).toBe("Rua Cliente, 123");
  });

  it("preserva o evento personalizado e o fluxo de atendimento humano", async () => {
    const fetchMock = mockOrderEndpoint();
    renderOrder({ ...restaurant, store: { ...restaurant.store, segment: "CONFECTIONERY" } });

    fireEvent.click(screen.getByRole("radio", { name: /Casamento \/ personalizado/ }));
    advance();
    fireEvent.change(screen.getByLabelText("Data e hora do evento/entrega"), { target: { value: "2027-01-20T15:00" } });
    fireEvent.change(screen.getByLabelText("Quantidade de convidados"), { target: { value: "40" } });
    advance();
    advance();
    advance();
    fireEvent.click(screen.getByRole("button", { name: "Retirada na loja" }));
    advance();
    fillCustomer();

    fireEvent.click(screen.getByRole("button", { name: "Enviar e falar com atendente" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(payload).not.toHaveProperty("needsHumanConversation");
    expect(payload).toMatchObject({
      eventType: "CASAMENTO_PERSONALIZADO",
      guestsCount: 40,
      answers: { eventType: "CASAMENTO_PERSONALIZADO", guestsCount: 40 },
    });
    expect(await screen.findByRole("heading", { name: "Solicitação enviada!" })).toBeTruthy();
  });

  it("limpa uma busca sem resultados e edita o carrinho sem sair do catálogo", () => {
    renderOrder(restaurant);
    fireEvent.change(screen.getByLabelText("Buscar"), { target: { value: "não existe" } });
    expect(screen.getByText("Nenhum item encontrado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver todos os itens" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    fireEvent.click(screen.getByRole("button", { name: /Seu pedido/ }));
    const cart = within(screen.getByRole("dialog"));
    expect(cart.getByText("1× Pizza Mussarela M")).toBeTruthy();
    fireEvent.click(cart.getByRole("button", { name: "Aumentar Pizza Mussarela M" }));
    expect(cart.getByText("2× Pizza Mussarela M")).toBeTruthy();
    fireEvent.click(cart.getByRole("button", { name: "Voltar ao pedido" }));
    expect(screen.getByRole("heading", { name: "Cardápio" })).toBeTruthy();
  });

  it("permite personalizar item simples e preserva as observações em linhas distintas", () => {
    renderOrder(restaurant);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    fireEvent.click(screen.getByRole("button", { name: "Personalizar Pizza Mussarela M" }));
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.change(sheet.getByLabelText("Observação deste item"), { target: { value: "sem cebola" } });
    fireEvent.click(sheet.getByRole("button", { name: /Adicionar ao pedido/ }));
    fireEvent.click(screen.getByRole("button", { name: /Seu pedido/ }));
    const cart = within(screen.getByRole("dialog"));
    expect(cart.getAllByText("1× Pizza Mussarela M")).toHaveLength(2);
    expect(cart.getByText("sem cebola")).toBeTruthy();
  });

  it("mantém o pedido e permite nova tentativa após falha da API", async () => {
    const fetchMock = mockOrderEndpoint();
    fetchMock.mockRejectedValueOnce(new Error("simulação sem conexão"));
    renderOrder(restaurant);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar" }));
    advance();
    fireEvent.click(screen.getByRole("button", { name: "Retirada na loja" }));
    advance();
    fillCustomer();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido para a loja" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Cliente de teste")).toBeTruthy();
    await waitFor(() => expect((screen.getByRole("button", { name: "Enviar pedido para a loja" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido para a loja" }));
    expect(await screen.findByRole("heading", { name: "Pedido enviado!" })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

});
