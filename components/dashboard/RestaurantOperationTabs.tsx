"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, Barcode, CalendarClock, ClipboardList, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { useT, useLocale } from "@/i18n/provider";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import type { AuthSession } from "@/lib/auth/types";
import { normalizeSegment, resolveModules, scheduledOrdersLabel } from "@/lib/segments";
import { isOperationPath, operationLinks, restaurantOperationArea, type RestaurantOperationKey } from "@/lib/restaurant-operation";

import { SALES_CHANNELS, WORKSPACE_HOME } from "@/lib/workspaces";

const icons = { orders: ClipboardList, tables: UtensilsCrossed, scheduledOrders: CalendarClock, kitchen: ClipboardList, sales: ShoppingBag, cash: Banknote, pos: Barcode };

export default function RestaurantOperationTabs({ session }: { session: AuthSession }) {
  const pathname = usePathname();
  const t = useT();
  const locale = useLocale();
  const { data: settings } = useCompanySettings();
  const segment = normalizeSegment(settings?.presetSegment ?? settings?.segment ?? session.company.presetSegment ?? session.company.segment);
  if (segment !== "RESTAURANT" || pathname === WORKSPACE_HOME.sales || pathname === SALES_CHANNELS) return null;
  const area = restaurantOperationArea(pathname);
  if (!area) return null;
  const modules = resolveModules(segment, settings?.modules ?? session.company.modules);
  const links = operationLinks(area, modules, session.membership.role);
  if (links.length < 2) return null;
  const label = (key: RestaurantOperationKey) => key === "scheduledOrders"
    ? scheduledOrdersLabel(segment, locale)
    : t(`navigation.operationTabs.${key}`);
  return (
    <nav aria-label={t(`navigation.operationTabs.${area === "orders" ? "ordersArea" : "salesAndCash"}`)} className="mb-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 print:hidden">
      {links.map(({ key, href }) => {
        const Icon = icons[key];
        const active = isOperationPath(pathname, href);
        return <Link key={key} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 ${active ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}>
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          {label(key)}
        </Link>;
      })}
    </nav>
  );
}
