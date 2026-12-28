import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import ResourcePanel, { type ResourceReport } from "@/components/system-admin/ResourcePanel";
import pt from "@/messages/pt-BR/system-admin.json";
import portugal from "@/messages/pt-PT/system-admin.json";
import en from "@/messages/en-US/system-admin.json";
import es from "@/messages/es-ES/system-admin.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

describe("consumo no painel administrativo", () => {
  it("mantém todas as traduções do monitor", () => {
    for (const catalog of [portugal, en, es]) {
      expect(Object.keys(catalog.resources).sort()).toEqual(Object.keys(pt.resources).sort());
    }
  });

  it("mostra limites, pausa, falta de medição e motivo do alerta", () => {
    const report: ResourceReport = {
      at: "2026-12-28T12:00:00Z", samples: 5, whatsappEnabled: false,
      values: { rss: 1024 ** 2, heap: 90, network: null, writes: 0, queue: 0, reconnects: 0, errors: 0 },
      limits: { rss: 400 * 1024 ** 2, heap: 85, network: 1024, writes: 1024, queue: 24, reconnects: 3, errors: 1 },
      alerts: ["heap"],
    };
    const html = renderToStaticMarkup(
      <I18nProvider locale="pt-BR" messages={{ systemAdmin: pt }}>
        <ResourcePanel report={report} />
      </I18nProvider>
    );
    expect(html).toContain("Limite de alerta atingido");
    expect(html).toContain("90%");
    expect(html).toContain("Sem medição");
    expect(html).toContain("Pausado");
    expect(html).toContain("5 amostras");
  });
});
