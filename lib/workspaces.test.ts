import { describe, expect, it } from "vitest";

import { SALES_CHANNELS, WORKSPACE_HOME, unitSwitchDestination, workspaceForPath } from "@/lib/workspaces";

describe("workspaceForPath", () => {
  it.each([WORKSPACE_HOME.sales, SALES_CHANNELS, "/pdv", "/vendas/nova", "/clientes/123/editar", "/caixa", "/pedidos", "/cozinha", "/mesas", "/encomendas"])(
    "opens the sales workspace for %s",
    (pathname) => expect(workspaceForPath(pathname)).toBe("sales"),
  );

  it.each([WORKSPACE_HOME.management, "/estoque/lotes", "/financeiro", "/unidades", "/configuracoes", "/vendas-externas"])(
    "opens the management workspace for %s",
    (pathname) => expect(workspaceForPath(pathname)).toBe("management"),
  );
});


describe("unit switch destinations", () => {
  const session = { company: { accessBlocked: false }, security: { nextStep: null } } as Parameters<typeof unitSwitchDestination>[1];

  it("keeps the workspace and drops the previous store's record route", () => {
    const destination = unitSwitchDestination("sales", session, "Loja alterada");
    const url = new URL(destination, "https://example.test");
    expect(url.pathname).toBe(WORKSPACE_HOME.sales);
    expect(url.searchParams.get("toast")).toBe("Loja alterada");
    expect(unitSwitchDestination("management", session, "Loja alterada")).toMatch(/^\/dashboard\?/);
  });

  it("honors account and billing gates on the destination session", () => {
    const billing = { ...session, company: { ...session.company, accessBlocked: true } };
    expect(unitSwitchDestination("sales", billing, "Loja alterada")).toBe("/assinatura/cobrancas");
    expect(unitSwitchDestination("sales", {
      ...billing,
      security: { ...session.security, nextStep: "mfa" },
    }, "Loja alterada")).toBe("/seguranca-da-conta");
  });
});
