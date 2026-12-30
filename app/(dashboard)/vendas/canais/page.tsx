import { redirect } from "next/navigation";

import SettingsPanel from "@/components/settings/SettingsPanel";
import { getTranslator } from "@/i18n/server";
import { getCurrentSession } from "@/lib/auth/server";
import { can } from "@/lib/permissions";
import { isSalesChannelTab, WORKSPACE_HOME } from "@/lib/workspaces";

export async function generateMetadata() {
  const { t } = await getTranslator();
  return { title: t("navigation.workspaces.channels") };
}

export default async function SalesChannelsPage({ searchParams }: { searchParams: Promise<{ secao?: string | string[] }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (!can(session.membership.role, "company:configure")) redirect(WORKSPACE_HOME.sales);
  const { secao } = await searchParams;
  const tab = isSalesChannelTab(secao) ? secao : "publicLink";
  return <SettingsPanel key={tab} initialTab={tab} commercial />;
}
