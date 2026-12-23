"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import QueryProvider from "./QueryProvider";
import { activateUnitScope, listenContextChanged, subscribeTransition, getUnitScope, isScopeTransitioning, type UnitScope } from "@/lib/auth/unit-scope";

/** No operational child mounts before its authenticated store scope is established. */
export default function UnitQueryProvider({scope,children}:{scope:UnitScope;children:ReactNode}) {
  const {userId,companyId}=scope;
  const active=useSyncExternalStore(subscribeTransition,getUnitScope,()=>null);
  const ready=active?.userId===userId && active?.companyId===companyId;
  const transitioning=useSyncExternalStore(subscribeTransition,isScopeTransitioning,()=>false);
  useLayoutEffect(()=>{
    const deactivate=activateUnitScope({userId,companyId});
    const unsubscribe=listenContextChanged(()=>window.location.reload());
    return ()=>{ unsubscribe(); deactivate(); };
  },[userId,companyId]);
  return <>
    {(!ready||transitioning) && <div role="status" aria-live="polite" className="p-8 text-center text-sm text-slate-600">Carregando loja...</div>}
    {ready && <div hidden={transitioning} inert={transitioning}><QueryProvider>{children}</QueryProvider></div>}
  </>;
}