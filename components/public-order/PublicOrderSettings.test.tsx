import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import publicOrder from "@/messages/pt-BR/public-order.json";
import PublicOrderSettings from "./PublicOrderSettings";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  company: { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: true } },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/settings/hooks/useSettings", () => ({
  useCompanySettings: () => ({ data: mocks.company }),
  useSaveCompanySettings: () => ({ mutateAsync: mocks.save, isPending: false }),
}));
vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}));

function renderSettings() {
  render(<I18nProvider locale="pt-BR" messages={{ publicOrder }}><PublicOrderSettings /></I18nProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.save.mockResolvedValue({});
});
afterEach(cleanup);

describe("PublicOrderSettings", () => {
  it("mostra o link publicado sem ocupar toda a agenda e preserva o rascunho", () => {
    renderSettings();
    const openLink = screen.getByRole("link", { name: /Abrir/ });
    expect(openLink.getAttribute("href")).toBe("https://www.mangora.com.br/pedido/loja-publicada");
    expect(screen.queryByText("Alterações não salvas")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    fireEvent.change(screen.getByLabelText(publicOrder.owner.slug), { target: { value: "novo-slug" } });
    expect(screen.getByText("Alterações não salvas")).toBeTruthy();
    expect(openLink.getAttribute("href")).toBe("https://www.mangora.com.br/pedido/loja-publicada");
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    expect((screen.getByLabelText(publicOrder.owner.slug) as HTMLInputElement).value).toBe("novo-slug");
  });

  it("publica a origem do mapa apenas no salvamento explícito", async () => {
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    const field = screen.getByLabelText(publicOrder.owner.publicLocationAddress);
    expect((field as HTMLInputElement).value).toBe("");
    fireEvent.change(field, { target: { value: " Rua Loja, 10, Recife " } });
    expect(mocks.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: publicOrder.owner.save }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ publicOrderConfig: expect.objectContaining({ publicLocationAddress: "Rua Loja, 10, Recife" }) })));
  });

  it("valida números e salva as configurações apenas com ação explícita", async () => {
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    fireEvent.change(screen.getByLabelText(publicOrder.owner.depositPercent), { target: { value: "101" } });
    expect((screen.getByRole("button", { name: publicOrder.owner.save }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(publicOrder.owner.depositPercent), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText(publicOrder.owner.slug), { target: { value: "novo-slug" } });
    fireEvent.click(screen.getByRole("button", { name: publicOrder.owner.save }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ slug: "novo-slug", publicOrderConfig: expect.objectContaining({ depositPercent: 20, enabled: true }) })));
  });
});
