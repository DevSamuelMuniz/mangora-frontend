import Link from "next/link";
import { Boxes, ClipboardList, Coins, Package, Wrench } from "lucide-react";
import type { MembershipRole } from "@/lib/auth/types";
import { can } from "@/lib/permissions";
import { getTranslator } from "@/i18n/server";
import { getSegmentPreset, resolveModules, segmentLabel, type RawModules, type SegmentKey } from "@/lib/segments";

export default async function SegmentHome({ segment, modules: rawModules, role }: { segment: SegmentKey; modules?: RawModules; role: MembershipRole }) {
  const { t } = await getTranslator();
  const preset = getSegmentPreset(segment);
  const modules = resolveModules(segment, rawModules);
  const canManage = can(role, "financial:history");
  const actions = [
    {
      visible: true,
      href: canManage ? "/produtos?acao=novo" : "/produtos",
      label: canManage ? t("workspace.modal.newProduct") : segmentLabel(preset, "products", t("navigation.items.products")),
      icon: Package,
    },
    {
      visible: modules.has("inventory"),
      href: canManage ? "/estoque/entrada" : "/estoque",
      label: canManage ? t("stock.intake.title") : segmentLabel(preset, "stock", t("navigation.items.stock")),
      icon: Boxes,
    },
    { visible: canManage && modules.has("purchases"), href: "/compras?acao=novo", label: t("workspace.modal.newPurchase"), icon: ClipboardList },
    { visible: canManage && modules.has("services"), href: "/servicos", label: t("navigation.items.services"), icon: Wrench },
    { visible: canManage, href: "/financeiro", label: t("navigation.items.finance"), icon: Coins },
  ].filter(({ visible }) => visible);

  return (
    <nav aria-label={t("navigation.workspaces.management")} className="mt-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3">
      {actions.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-800 hover:border-orange-200 hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
        >
          <Icon className="size-4 text-orange-700" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
