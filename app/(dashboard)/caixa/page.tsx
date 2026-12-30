import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CashRegisterPanel from "@/components/cash-registers/CashRegisterPanel";
import { can } from "@/lib/permissions";
import { WORKSPACE_HOME } from "@/lib/workspaces";
import { getCurrentSession } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Controle de caixa", description: "Abra, movimente e confira o caixa da empresa." };

export default async function CashRegisterPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (!can(session.membership.role, "cash:operate")) redirect(WORKSPACE_HOME.sales);
  return <CashRegisterPanel />;
}
