import type { AuthSession } from "@/lib/auth/types";
import { isOperationPath } from "@/lib/restaurant-operation";

export const WORKSPACE_HOME = {
  management: "/dashboard",
  sales: "/vendas/visao-geral",
} as const;

export const SALES_CHANNELS = "/vendas/canais";
const salesChannelTabs = ["publicLink", "whatsapp", "orders", "sales"] as const;
export type SalesChannelTab = typeof salesChannelTabs[number];

export function isSalesChannelTab(tab: unknown): tab is SalesChannelTab {
  return salesChannelTabs.some((section) => section === tab);
}

export function salesChannelHref(tab: SalesChannelTab = "publicLink") {
  return tab === "publicLink" ? SALES_CHANNELS : `${SALES_CHANNELS}?secao=${tab}`;
}
export const WORKSPACE_NAVIGATION_EVENT = "mangora:workspace-navigation";

export type Workspace = keyof typeof WORKSPACE_HOME;

export function workspaceNavigationAllowed() {
  return window.dispatchEvent(new Event(WORKSPACE_NAVIGATION_EVENT, { cancelable: true }));
}

export function unitSwitchDestination(workspace: Workspace, session: Pick<AuthSession, "company" | "security">, message: string) {
  if (session.security.nextStep) return "/seguranca-da-conta";
  if (session.company.accessBlocked) return "/assinatura/cobrancas";
  return `${WORKSPACE_HOME[workspace]}?${new URLSearchParams({ toast: message })}`;
}

const salesRoutes = ["/vendas", "/pdv", "/clientes", "/caixa", "/pedidos", "/mesas", "/cozinha", "/encomendas"];

export function workspaceForPath(pathname: string): Workspace {
  return salesRoutes.some((route) => isOperationPath(pathname, route)) ? "sales" : "management";
}
