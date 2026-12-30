import { getTranslator } from "@/i18n/server";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/server";
import { can } from "@/lib/permissions";
import type { Metadata } from "next";

import CustomerCatalog from "@/components/customers/CustomerCatalog";
import CustomerForm from "@/components/customers/CustomerForm";
import WorkspaceModal from "@/components/ui/WorkspaceModal";

export const metadata: Metadata = {
  title: "Clientes",
  description: "Gerencie os clientes da sua empresa.",
};

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ acao?: string; id?: string }> }) {
  const { t } = await getTranslator();
  const { acao, id } = await searchParams;
  const editing = acao === "editar" && Boolean(id);
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  const role = session.membership.role;
  const canWrite = can(role, "customers:write");
  if ((acao === "novo" || editing) && !canWrite) redirect("/clientes");
  return <><CustomerCatalog canWrite={canWrite} canRemove={can(role, "financial:history")} />{(acao === "novo" || editing) && <WorkspaceModal closeHref="/clientes" label={editing ? t("workspace.modal.editCustomer") : t("workspace.modal.newCustomer")}><CustomerForm customerId={editing ? id : undefined} /></WorkspaceModal>}</>;
}
