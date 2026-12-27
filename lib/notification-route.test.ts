import { describe, expect, it } from "vitest";
import { isPublicOrderNotification, notificationHref } from "./notification-route";

describe("notificationHref", () => {
  it("tipo de pedido público leva a Encomendas", () => {
    expect(notificationHref({ type: "PUBLIC_ORDER" })).toBe("/encomendas");
    expect(notificationHref({ type: "PUBLIC_ORDER_CREATED" })).toBe("/encomendas");
    expect(notificationHref({ type: "SCHEDULED_ORDER" })).toBe("/encomendas");
  });

  it("rota explícita de encomendas/pedido público normaliza para /encomendas", () => {
    expect(notificationHref({ type: "INFO", href: "/encomendas?pedido=1" })).toBe("/encomendas");
    expect(notificationHref({ type: "INFO", metadata: { route: "/scheduled-orders/1" } })).toBe("/encomendas");
    expect(notificationHref({ type: "INFO", link: "/estoque" })).toBe("/estoque");
  });

  it("INFO antiga de pedido do link leva a Encomendas pelo texto", () => {
    expect(notificationHref({ type: "INFO", title: "Novo pedido pelo link público", description: "ENC-000001" })).toBe("/encomendas");
    expect(isPublicOrderNotification({ type: "INFO", title: "Nova encomenda recebida" })).toBe(true);
  });

  it("não quebra notificações antigas nem aceita link externo", () => {
    expect(notificationHref({ type: "INFO", title: "Aviso geral" })).toBe("/dashboard");
    expect(notificationHref({ type: "LOW_STOCK" })).toBe("/estoque");
    expect(notificationHref({ type: "INFO", href: "https://example.com/encomendas" })).toBe("/dashboard");
    expect(notificationHref({})).toBe("/dashboard");
  });
});
