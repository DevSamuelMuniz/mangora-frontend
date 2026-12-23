export type UnitScope = Readonly<{ userId: string; companyId: string }>;
const CHANGE_KEY = "mangora:authenticated-context-changed";
let active: UnitScope | null = null;
let generation = 0;
let transitioning = false;
const listeners = new Set<() => void>();
export function subscribeTransition(listener:()=>void) { listeners.add(listener); return ()=>{listeners.delete(listener);}; }
function emitTransition(){for(const listener of listeners) listener();}

export function scopeKey(scope: UnitScope) {
  return JSON.stringify([scope.userId, scope.companyId]);
}

export function getUnitScope() { return active; }
export function getScopeGeneration() { return generation; }
export function isScopeTransitioning() { return transitioning; }

export function activateUnitScope(scope: UnitScope) {
  active = scope;
  transitioning = false;
  generation++; emitTransition();
  return () => {
    if (active === scope) { active = null; generation++; emitTransition(); }
  };
}

export function scopeHeaders(scope: UnitScope | null): Record<string,string> {
  return scope ? {"x-expected-company-id":scope.companyId,"x-expected-user-id":scope.userId} : {};
}

export function beginUnitTransition() { transitioning = true; generation++; emitTransition(); }
export function endUnitTransition() { transitioning = false; generation++; emitTransition(); }

export function notifyContextChanged() {
  if(active) beginUnitTransition();
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(CHANGE_KEY, String(Date.now()) + Math.random()); } catch { /* backend guard still protects requests */ }
  }
}

export function listenContextChanged(onChange: () => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === CHANGE_KEY) { beginUnitTransition(); onChange(); }
  };
  const restored = (event: PageTransitionEvent) => {
    if (event.persisted) { beginUnitTransition(); onChange(); }
  };
  window.addEventListener("storage", handler);
  window.addEventListener("pageshow", restored);
  return () => { window.removeEventListener("storage", handler); window.removeEventListener("pageshow", restored); };
}