export type UnitScope = Readonly<{ userId: string; companyId: string }>;
const CHANGE_KEY = "mangora:authenticated-context-changed";
type ContextChange = "unit" | "session";
let active: UnitScope | null = null;
let generation = 0;
let transitioning = false;
let transitionTarget: string | null = null;
const listeners = new Set<() => void>();
export function subscribeTransition(listener:()=>void) { listeners.add(listener); return ()=>{listeners.delete(listener);}; }
function emitTransition(){for(const listener of listeners) listener();}

export function scopeKey(scope: UnitScope) {
  return JSON.stringify([scope.userId, scope.companyId]);
}

export function getUnitScope() { return active; }
export function getScopeGeneration() { return generation; }
export function isScopeTransitioning() { return transitioning; }
export function getUnitTransitionTarget() { return transitionTarget; }

export function activateUnitScope(scope: UnitScope) {
  active = scope;
  transitioning = false;
  transitionTarget = null;
  generation++; emitTransition();
  return () => {
    if (active === scope) { active = null; generation++; emitTransition(); }
  };
}

export function scopeHeaders(scope: UnitScope | null): Record<string,string> {
  return scope ? {"x-expected-company-id":scope.companyId,"x-expected-user-id":scope.userId} : {};
}

export function beginUnitTransition(tradeName?: string | null) { transitioning = true; transitionTarget = tradeName?.trim() || null; generation++; emitTransition(); }
export function endUnitTransition() { transitioning = false; transitionTarget = null; generation++; emitTransition(); }

export function notifyContextChanged(change: ContextChange = "session") {
  if(active) beginUnitTransition(transitionTarget);
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(CHANGE_KEY, `${change}:${Date.now()}:${Math.random()}`); } catch { /* backend guard still protects requests */ }
  }
}

export function listenContextChanged(onChange: (change: ContextChange) => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === CHANGE_KEY) {
      beginUnitTransition();
      onChange(event.newValue?.startsWith("unit:") ? "unit" : "session");
    }
  };
  const restored = (event: PageTransitionEvent) => {
    if (event.persisted) { beginUnitTransition(); onChange("session"); }
  };
  window.addEventListener("storage", handler);
  window.addEventListener("pageshow", restored);
  return () => { window.removeEventListener("storage", handler); window.removeEventListener("pageshow", restored); };
}