"use client";

import WorkspaceLink from "./WorkspaceLink";
import { ArrowLeftRight, ShoppingBag, Store } from "lucide-react";
import { useT } from "@/i18n/provider";
import { WORKSPACE_HOME, type Workspace } from "@/lib/workspaces";

export default function WorkspaceSwitcher({ workspace }: { workspace: Workspace }) {
  const t = useT();
  const target = workspace === "sales" ? "management" : "sales";
  const Icon = workspace === "sales" ? ShoppingBag : Store;
  const current = t(`navigation.workspaces.${workspace}`);
  const destination = t(`navigation.workspaces.${target}`);

  return (
    <WorkspaceLink
      href={WORKSPACE_HOME[target]}
      aria-label={t("navigation.workspaces.switchTo", { destination })}
      title={t("navigation.workspaces.switchTo", { destination })}
      className="flex min-h-10 min-w-0 items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-2 text-orange-800 transition hover:bg-orange-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 sm:px-3"
    >
      <Icon className="size-4 shrink-0 max-[370px]:hidden" aria-hidden="true" />
      <span className="text-xs font-bold leading-tight">
        <span className="sm:hidden">{t(`navigation.workspaces.${workspace}Short`)}</span>
        <span className="hidden sm:inline">{current}</span>
      </span>
      <ArrowLeftRight className="size-3.5 shrink-0" aria-hidden="true" />
    </WorkspaceLink>
  );
}
