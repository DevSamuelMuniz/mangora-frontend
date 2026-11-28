"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import type { AuthSession } from "@/lib/auth/types";
import { getBusinessProfile, normalizeBusinessSegment } from "@/lib/business-profiles";

function useProfileState(session: AuthSession) {
  const { data } = useCompanySettings();
  const segment = normalizeBusinessSegment(data?.id === session.company.id ? data.segment : session.company.segment);
  const storageKey = `mangora-all-modules:${session.company.id}:${session.user.id}`;
  const [fallback, setFallback] = useState(false);
  const showAll = useSyncExternalStore(
    (notify) => {
      window.addEventListener("storage", notify);
      window.addEventListener("mangora-modules-change", notify);
      return () => { window.removeEventListener("storage", notify); window.removeEventListener("mangora-modules-change", notify); };
    },
    () => { try { return window.localStorage.getItem(storageKey) === "true"; } catch { return fallback; } },
    () => false,
  );
  function toggleAll() {
    try { window.localStorage.setItem(storageKey, String(!showAll)); } catch { setFallback(!showAll); }
    window.dispatchEvent(new Event("mangora-modules-change"));
  }
  return { session, segment, profile: getBusinessProfile(segment), showAll, toggleAll };
}
const BusinessProfileContext = createContext<ReturnType<typeof useProfileState> | null>(null);
export default function BusinessProfileProvider({ session, children }: { session: AuthSession; children: ReactNode }) {
  const value = useProfileState(session);
  return <BusinessProfileContext.Provider value={value}>{children}</BusinessProfileContext.Provider>;
}
export function useBusinessProfile() {
  const value = useContext(BusinessProfileContext);
  if (!value) throw new Error("BusinessProfileProvider is required");
  return value;
}
