import { describe, expect, it, vi } from "vitest";

import SettingsPage from "@/app/(dashboard)/configuracoes/page";
import SalesChannelsPage from "@/app/(dashboard)/vendas/canais/page";

const session = vi.hoisted(() => ({ membership: { role: "OWNER" } }));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => { throw new Error(href); },
}));
vi.mock("@/i18n/server", () => ({ getTranslator: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getCurrentSession: () => Promise.resolve(session) }));
vi.mock("@/components/settings/SettingsPanel", () => ({ default: () => null }));

describe("sales channel routes", () => {
  it.each([
    ["publicLink", "/vendas/canais"],
    ["whatsapp", "/vendas/canais?secao=whatsapp"],
    ["orders", "/vendas/canais?secao=orders"],
    ["sales", "/vendas/canais?secao=sales"],
  ])("redirects the legacy %s tab to %s", async (secao, href) => {
    await expect(SettingsPage({ searchParams: Promise.resolve({ secao }) })).rejects.toThrow(href);
  });

  it("keeps general settings links and opens the linked channel tab", async () => {
    const management = await SettingsPage({ searchParams: Promise.resolve({ secao: "security" }) });
    const channel = await SalesChannelsPage({ searchParams: Promise.resolve({ secao: "orders" }) });
    expect(management.props).toMatchObject({ initialTab: "security", showSalesChannels: true });
    expect(channel.props).toMatchObject({ initialTab: "orders", commercial: true });
  });

  it("uses the public link tab for an invalid section and retains the owner/admin guard", async () => {
    const channel = await SalesChannelsPage({ searchParams: Promise.resolve({ secao: ["sales", "whatsapp"] }) });
    expect(channel.props.initialTab).toBe("publicLink");
    session.membership.role = "SELLER";
    try {
      await expect(SalesChannelsPage({ searchParams: Promise.resolve({ secao: "orders" }) })).rejects.toThrow("/vendas/visao-geral");
    } finally {
      session.membership.role = "OWNER";
    }
  });
});
