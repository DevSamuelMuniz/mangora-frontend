"use client";

import { useEffect, type RefObject } from "react";

import { useT } from "@/i18n/provider";
import { isScopeTransitioning } from "@/lib/auth/unit-scope";
import { WORKSPACE_NAVIGATION_EVENT } from "@/lib/workspaces";

export function useWorkspaceDraftGuard(dirty: boolean, saving: boolean, dirtyRef?: RefObject<boolean>) {
  const t = useT();
  useEffect(() => {
    if (!dirty && !saving) return;

    function checkDraft(event: Event) {
      if (event.defaultPrevented || saving || !window.confirm(t("settings.panel.saveBar.discardDescription"))) {
        event.preventDefault();
      }
    }

    function beforeUnload(event: BeforeUnloadEvent) {
      if (isScopeTransitioning() || !(dirtyRef?.current ?? dirty)) return;
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(WORKSPACE_NAVIGATION_EVENT, checkDraft);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener(WORKSPACE_NAVIGATION_EVENT, checkDraft);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [dirty, saving, dirtyRef, t]);
}
