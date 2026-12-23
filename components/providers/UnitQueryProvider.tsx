"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import QueryProvider from "./QueryProvider";
import StoreTransitionScreen from "./StoreTransitionScreen";
import { activateUnitScope, listenContextChanged, subscribeTransition, getUnitScope, isScopeTransitioning, getUnitTransitionTarget, type UnitScope } from "@/lib/auth/unit-scope";

/** No operational child mounts before its authenticated store scope is established. */
export default function UnitQueryProvider({scope,tradeName,children}:{scope:UnitScope;tradeName?:string;children:ReactNode}) {
  const {userId,companyId}=scope;
  const active=useSyncExternalStore(subscribeTransition,getUnitScope,()=>null);
  const ready=active?.userId===userId && active?.companyId===companyId;
  const transitioning=useSyncExternalStore(subscribeTransition,isScopeTransitioning,()=>false);
  const target=useSyncExternalStore(subscribeTransition,getUnitTransitionTarget,()=>null);
  useLayoutEffect(()=>{
    const deactivate=activateUnitScope({userId,companyId});
    const unsubscribe=listenContextChanged(()=>window.location.reload());
    return ()=>{ unsubscribe(); deactivate(); };
  },[userId,companyId]);
  return <>
    {(!ready||transitioning) && <StoreTransitionScreen tradeName={transitioning ? target : tradeName} />}
    {ready && <div hidden={transitioning} inert={transitioning}><QueryProvider>{children}</QueryProvider></div>}
  </>;
}