"use client";

import Link from "next/link";
import { ArrowUpRight, Boxes, Barcode, ClipboardCheck, ClipboardList, Layers3, Package, Users, Wrench, FileText, CircleDollarSign, type LucideIcon } from "lucide-react";
import { useT } from "@/i18n/provider";
import { useBusinessProfile } from "./BusinessProfileProvider";
import type { BusinessModule } from "@/lib/business-profiles";

const shortcuts: Partial<Record<BusinessModule, { href: string; icon: LucideIcon; management?: boolean }>> = {
  products: { href: "/produtos", icon: Package }, labels: { href: "/etiquetas", icon: Barcode },
  stock: { href: "/estoque", icon: Boxes }, batches: { href: "/estoque/lotes", icon: Layers3, management: true },
  inventory: { href: "/estoque/inventario", icon: ClipboardCheck, management: true }, purchases: { href: "/compras", icon: ClipboardList, management: true },
  services: { href: "/servicos", icon: Wrench, management: true }, customers: { href: "/clientes", icon: Users },
  orders: { href: "/pedidos", icon: FileText }, finance: { href: "/financeiro", icon: CircleDollarSign, management: true },
};
export default function QuickActions() {
  const t = useT();
  const { profile, segment, session } = useBusinessProfile();
  const management = ["OWNER", "ADMIN", "MANAGER"].includes(session.membership.role);
  return <article className="mangora-quick-actions rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <h2 className="text-sm font-bold text-slate-950">{t("navigation.business.shortcuts")}</h2>
    <p className="mt-1 text-xs text-slate-500">{t(`navigation.business.segments.${segment}`)}</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <Link href="/pdv" className="flex min-h-11 items-center justify-between rounded-xl bg-orange-50 px-3 text-xs font-bold text-orange-700 focus-visible:outline-2 focus-visible:outline-orange-500 sm:col-span-2">{t("dashboard.quickActions.newSale")}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
      {profile.shortcuts.map((key) => {
        const action = shortcuts[key];
        if (!action || (action.management && !management)) return null;
        const Icon = action.icon;
        return <Link key={key} href={action.href} className="group flex min-h-16 items-center gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:border-orange-200 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-orange-500">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-orange-600" />
          <span className="min-w-0 flex-1 text-xs font-bold text-slate-800">{t(`navigation.items.${key}`)}</span>
          <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
        </Link>;
      })}
    </div>
  </article>;
}
