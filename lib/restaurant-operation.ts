import type { MembershipRole } from "@/lib/auth/types";
import { can } from "@/lib/permissions";
import { isNavItemVisible, type ModuleKey } from "@/lib/segments";

export const RESTAURANT_ORDER_KEYS = ["orders", "tables", "scheduledOrders"] as const;
export const RESTAURANT_SALES_KEYS = ["sales", "cash", "pos"] as const;
export type RestaurantOperationKey = typeof RESTAURANT_ORDER_KEYS[number] | typeof RESTAURANT_SALES_KEYS[number] | "kitchen";
export type RestaurantOperationArea = "orders" | "salesAndCash";
export type OperationLink = { key: RestaurantOperationKey; href: string };

const links: Record<RestaurantOperationKey, OperationLink> = {
  orders: { key: "orders", href: "/pedidos" },
  tables: { key: "tables", href: "/mesas" },
  scheduledOrders: { key: "scheduledOrders", href: "/encomendas" },
  kitchen: { key: "kitchen", href: "/cozinha" },
  sales: { key: "sales", href: "/vendas" },
  cash: { key: "cash", href: "/caixa" },
  pos: { key: "pos", href: "/pdv" },
};

export function canAccessCash(role: MembershipRole): boolean {
  return can(role, "cash:operate");
}

export function operationLinks(area: RestaurantOperationArea, modules: Set<ModuleKey>, role: MembershipRole): OperationLink[] {
  const keys = area === "orders" ? RESTAURANT_ORDER_KEYS : RESTAURANT_SALES_KEYS;
  return keys.filter((key) =>
    isNavItemVisible(key, modules) &&
    (key !== "cash" || canAccessCash(role)) &&
    (key !== "pos" || can(role, "sales:operate")),
  ).map((key) => links[key]);
}

export function isOperationPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}

export function restaurantOperationArea(pathname: string): RestaurantOperationArea | null {
  if (RESTAURANT_ORDER_KEYS.some((key) => isOperationPath(pathname, links[key].href))) return "orders";
  if (RESTAURANT_SALES_KEYS.some((key) => isOperationPath(pathname, links[key].href))) return "salesAndCash";
  return null;
}

export type OperationMenuEntry = { key: "orders" | "kitchen" | "salesAndCash"; href: string; area?: RestaurantOperationArea };

export function restaurantOperationMenu(modules: Set<ModuleKey>, role: MembershipRole, simpleMode = false): OperationMenuEntry[] {
  const orders = operationLinks("orders", modules, role);
  const sales = operationLinks("salesAndCash", modules, role);
  return [
    ...(!simpleMode && orders.length ? [{ key: "orders" as const, href: orders[0].href, area: "orders" as const }] : []),
    ...(!simpleMode && modules.has("kitchen") ? [{ key: "kitchen" as const, href: "/cozinha" }] : []),
    ...(sales.length ? [{ key: "salesAndCash" as const, href: sales[0].href, area: "salesAndCash" as const }] : []),
  ];
}
