import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import navigation from "@/messages/pt-BR/navigation.json";
import publicOrder from "@/messages/pt-BR/public-order.json";
import PublicOrderSettings from "./PublicOrderSettings";
const productId="11111111-1111-4111-8111-111111111111";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  company: { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: true } },
}));
vi.mock("@/features/products/hooks/useProducts",()=>({useProducts:()=>({data:[{id:"11111111-1111-4111-8111-111111111111",name:"Bolo de casamento",category:"Bolos de festa",active:true}],isLoading:false,isError:false})}));
vi.mock("@/features/services/hooks/useServices",()=>({useServices:()=>({data:[],isLoading:false,isError:false})}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/settings/hooks/useSettings", () => ({
  useCompanySettings: () => ({ data: mocks.company }),
  useSaveCompanySettings: () => ({ mutateAsync: mocks.save, isPending: false }),
}));
vi.mock("@/lib/api/client", () => ({
  apiRequest: vi.fn(async () => ({
    available: true, planAllowed: true, plan: "BUSINESS", unavailableReason: null, status: "DISCONNECTED",
    phoneNumber: null, riskAcceptedAt: null, lastConnectedAt: null,
    lastError: null, qr: null, pendingMessages: 0, failedMessages: 0,
  })),
}));
vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}));

function renderSettings() {
  render(<I18nProvider locale="pt-BR" messages={{ publicOrder, navigation }}><PublicOrderSettings /></I18nProvider>);
  // Editor nasce recolhido (UX 27/12): abre pelo botão, como o dono faz.
  const configure = screen.queryByRole("button", { name: "Configurar link" });
  if (configure) fireEvent.click(configure);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.save.mockResolvedValue({});
});
afterEach(cleanup);

describe("PublicOrderSettings", () => {
  it("configura modelo específico, agenda e retirada com a barra fixa de salvamento",async()=>{
    renderSettings();
    // Barra de salvar só aparece com alteração pendente.
    expect(screen.queryByLabelText(publicOrder.builder.saveBar)).toBeNull();
    fireEvent.change(screen.getByRole("combobox",{name:publicOrder.builder.templateLabel}),{target:{value:"SELECTED"}});
    fireEvent.click(screen.getByRole("checkbox",{name:/Bolo de casamento/}));
    fireEvent.change(screen.getByRole("combobox",{name:publicOrder.builder.scheduleLabel}),{target:{value:"OPTIONAL"}});
    fireEvent.click(screen.getByRole("checkbox",{name:publicOrder.builder.fulfillmentAuto}));
    fireEvent.click(screen.getByRole("checkbox",{name:publicOrder.details.delivery}));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByLabelText(publicOrder.builder.saveBar).className).toContain("fixed");
    fireEvent.click(screen.getByRole("button",{name:publicOrder.owner.save}));
    await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({publicOrderConfig:expect.objectContaining({cakeDetailItemIds:[productId],scheduleMode:"OPTIONAL",fulfillmentOptions:["PICKUP"]})})));
  });
  it("persiste uma seleção autoritativa de itens da unidade e o modo orçamento por produto",async()=>{
    renderSettings();
    fireEvent.click(screen.getByRole("button",{name:publicOrder.builder.showSelected}));
    expect(screen.getByText(publicOrder.builder.noneVisible)).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox",{name:/Bolo de casamento/}));
    fireEvent.click(screen.getByRole("checkbox",{name:publicOrder.builder.quoteEnable}));
    fireEvent.change(screen.getByRole("combobox",{name:publicOrder.builder.scope}),{target:{value:"itemIds"}});
    expect((screen.getByRole("button",{name:publicOrder.owner.save}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getAllByRole("checkbox",{name:/Bolo de casamento/}).at(-1)!);
    fireEvent.click(screen.getByRole("button",{name:publicOrder.owner.save}));
    await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({publicOrderConfig:expect.objectContaining({visibleItemIds:[productId],questions:[expect.objectContaining({id:"personalized",type:"boolean",required:true,appliesTo:{itemIds:[productId],categories:[],eventTypes:[]}})]})})));
  });
  it("salva vazio explicitamente se a unidade não publicar nenhum item",async()=>{
    renderSettings();
    fireEvent.click(screen.getByRole("button",{name:publicOrder.builder.showSelected}));
    fireEvent.click(screen.getByRole("button",{name:publicOrder.owner.save}));
    await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({publicOrderConfig:expect.objectContaining({visibleItemIds:[]})})));
  });
  it("não deixa ligar o link sem WhatsApp da loja", () => {
    mocks.company = { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: false } };
    try {
      renderSettings();
      fireEvent.click(screen.getByRole("switch", { name: publicOrder.owner.availability }));
      expect(screen.getByText(publicOrder.owner.whatsappRequired)).toBeTruthy();
      expect((screen.getByRole("button", { name: publicOrder.owner.save }) as HTMLButtonElement).disabled).toBe(true);
      // Número mora na aba WhatsApp (fonte única): aqui só o atalho.
      expect(screen.getByRole("link", { name: navigation.workspaces.configureWhatsApp }).getAttribute("href")).toBe("/vendas/canais?secao=whatsapp");
      expect(screen.queryByLabelText(publicOrder.owner.whatsappNumber)).toBeNull();
      expect(screen.queryByRole("link", { name: publicOrder.owner.shareWhatsApp })).toBeNull();
    } finally {
      mocks.company = { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: true } };
    }
  });

  it("mostra o link publicado sem ocupar toda a agenda e preserva o rascunho", () => {
    renderSettings();
    const openLink = screen.getByRole("link", { name: /^Abrir$/ });
    expect(openLink.getAttribute("href")).toBe("https://www.mangora.com.br/pedido/loja-publicada");
    expect(screen.queryByText("Alterações não salvas")).toBeNull();
    fireEvent.change(screen.getByLabelText(publicOrder.owner.slug), { target: { value: "novo-slug" } });
    expect(screen.getByText("Alterações não salvas")).toBeTruthy();
    expect(openLink.getAttribute("href")).toBe("https://www.mangora.com.br/pedido/loja-publicada");
    const share = screen.getByRole("link", { name: publicOrder.owner.shareWhatsApp });
    expect(new URL(share.getAttribute("href")!).searchParams.get("text")).toBe(openLink.getAttribute("href"));
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    fireEvent.click(screen.getByRole("button", { name: "Configurar link" }));
    expect((screen.getByLabelText(publicOrder.owner.slug) as HTMLInputElement).value).toBe("novo-slug");
  });

  it("endereço público e capacidade são atalhos para a fonte única", () => {
    renderSettings();
    expect(screen.queryByLabelText(publicOrder.owner.publicLocationAddress)).toBeNull();
    expect(screen.getByRole("link", { name: /editar na aba Loja/ }).getAttribute("href")).toBe("/configuracoes?secao=company");
    expect(screen.getByRole("link", { name: navigation.workspaces.configureOrders }).getAttribute("href")).toBe("/vendas/canais?secao=orders");
  });

  it("valida números e salva as configurações apenas com ação explícita", async () => {
    renderSettings();
    fireEvent.change(screen.getByLabelText(publicOrder.owner.depositPercent), { target: { value: "101" } });
    expect((screen.getByRole("button", { name: publicOrder.owner.save }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(publicOrder.owner.depositPercent), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText(publicOrder.owner.slug), { target: { value: "novo-slug" } });
    fireEvent.click(screen.getByRole("button", { name: publicOrder.owner.save }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ slug: "novo-slug", publicOrderConfig: expect.objectContaining({ depositPercent: 20, enabled: true }) })));
  });

  it("sem entitlement (Start): card vira cadeado com config preservada e CTA", () => {
    mocks.company = { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: true, whatsappNumber: "(81) 99999-0000" }, features: { publicOrderLink: false, whatsapp: false }, subscriptionPlan: "START", subscriptionStatus: "ACTIVE" } as typeof mocks.company;
    try {
      renderSettings();
      expect(screen.getByText(publicOrder.owner.planLockedTitle)).toBeTruthy();
      expect(screen.getByText(/mangora\.com\.br\/pedido\/loja-publicada/)).toBeTruthy();
      // WhatsApp não aparece fora da aba WhatsApp, nem no cadeado.
      expect(screen.queryByText(/99999-0000/)).toBeNull();
      expect(screen.getByRole("link", { name: publicOrder.owner.planLockedUpgrade }).getAttribute("href")).toBe("/assinatura");
      expect(screen.queryByRole("button", { name: "Configurar link" })).toBeNull();
    } finally {
      mocks.company = { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: true } };
    }
  });

  it("trial Start: CTA oferece trocar o teste para Business sem prorrogar", () => {
    mocks.company = { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: false }, features: { publicOrderLink: false, whatsapp: false }, subscriptionPlan: "START", subscriptionStatus: "TRIAL" } as typeof mocks.company;
    try {
      renderSettings();
      expect(screen.getByText(publicOrder.owner.planLockedTrialHint)).toBeTruthy();
      expect(screen.getByRole("link", { name: publicOrder.owner.planLockedTrialUpgrade })).toBeTruthy();
    } finally {
      mocks.company = { id: "store-1", slug: "loja-publicada", tradeName: "Minha Loja", publicOrderConfig: { enabled: true } };
    }
  });
});
