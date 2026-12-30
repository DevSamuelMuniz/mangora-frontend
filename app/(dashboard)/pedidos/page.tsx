import { getTranslator } from "@/i18n/server";
import { redirect } from "next/navigation";
import { can } from "@/lib/permissions";
import type { Metadata } from "next";

import OrderCatalog from "@/components/orders/OrderCatalog";
import NewOrderForm from "@/components/orders/NewOrderForm";
import WorkspaceModal from "@/components/ui/WorkspaceModal";
import { getCurrentSession } from "@/lib/auth/server";
import { normalizeSegment, resolveModules } from "@/lib/segments";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return {
    title: t("pageMeta.pedidos.title"),
    description: t("pageMeta.pedidos.description"),
  };
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ acao?: string }> }) {
  const { t } = await getTranslator();
  const { acao } = await searchParams;
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  const role = session.membership.role;
  const canOperate = can(role, "sales:operate");
  if (acao === "novo" && !canOperate) redirect("/pedidos");
  const segment = normalizeSegment(session.company.presetSegment ?? session.company.segment);
  const modules = resolveModules(segment, session.company.modules);
  return <><OrderCatalog restaurant={segment === "RESTAURANT"} scheduledEnabled={modules.has("scheduledOrders")} posEnabled={modules.has("pos")} canOperate={canOperate} canCancel={can(role, "financial:history")} />{acao === "novo" && <WorkspaceModal closeHref="/pedidos" label={t("workspace.modal.newOrder")} size="wide"><NewOrderForm /></WorkspaceModal>}</>;
}
