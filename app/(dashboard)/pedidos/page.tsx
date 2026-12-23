import { getTranslator } from "@/i18n/server";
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
  const segment = normalizeSegment(session?.company.presetSegment ?? session?.company.segment);
  const modules = resolveModules(segment, session?.company.modules);
  return <><OrderCatalog restaurant={segment === "RESTAURANT"} scheduledEnabled={modules.has("scheduledOrders")} posEnabled={modules.has("pos")} canOperate={Boolean(session && ["OWNER", "ADMIN", "MANAGER", "CASHIER", "SELLER"].includes(session.membership.role))} />{acao === "novo" && <WorkspaceModal closeHref="/pedidos" label={t("workspace.modal.newOrder")} size="wide"><NewOrderForm /></WorkspaceModal>}</>;
}
