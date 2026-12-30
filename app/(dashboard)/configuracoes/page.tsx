import { getTranslator } from "@/i18n/server";
import { redirect } from "next/navigation";
import type { Metadata } from "next";

import SettingsPanel from "@/components/settings/SettingsPanel";
import { getCurrentSession } from "@/lib/auth/server";
import { can } from "@/lib/permissions";
import { isSalesChannelTab, salesChannelHref } from "@/lib/workspaces";
import type { SettingsTab } from "@/types/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return {
    title: t("pageMeta.configuracoes.title"),
    description: t("pageMeta.configuracoes.description"),
  };
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ secao?: string | string[] }> }) {
  const { secao } = await searchParams;
  if (isSalesChannelTab(secao)) redirect(salesChannelHref(secao));

  const session = await getCurrentSession();
  const tabs: SettingsTab[] = ["company", "segment", "notifications", "security", "preferences"];
  const initialTab = tabs.find((tab) => tab === secao) ?? "company";
  return <SettingsPanel key={initialTab} initialTab={initialTab} showSalesChannels={Boolean(session && can(session.membership.role, "company:configure"))} />;
}
