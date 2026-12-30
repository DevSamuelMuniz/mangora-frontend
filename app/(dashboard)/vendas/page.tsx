import { getTranslator } from "@/i18n/server";
import { redirect } from "next/navigation";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import type { Metadata } from "next";

import SalesCatalog from "@/components/sales/SalesCatalog";
import NewSaleForm from "@/components/sales/NewSaleForm";
import WorkspaceModal from "@/components/ui/WorkspaceModal";
import { getCurrentSession } from "@/lib/auth/server";
import { can } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "Vendas",
  description: "Acompanhe as vendas da sua empresa.",
};

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ acao?: string }> }) {
  const { t } = await getTranslator();
  const { acao } = await searchParams;
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  const role = session.membership.role;
  const canOperate = can(role, "sales:operate");
  if (acao === "novo" && !canOperate) redirect("/vendas");
  const segment = normalizeSegment(session.company.presetSegment ?? session.company.segment);
  const modules = resolveModules(segment, session.company.modules);
  return <><SalesCatalog financialHistory={can(role, "financial:history")} canOperate={canOperate} posEnabled={modules.has("pos")} />{acao === "novo" && <WorkspaceModal closeHref="/vendas" label={t("workspace.modal.newSale")} size="wide"><NewSaleForm /></WorkspaceModal>}</>;
}
