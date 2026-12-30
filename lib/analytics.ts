/**
 * Analytics GA4 — eventos e propriedades de usuário (sem PII: nada de
 * e-mail, nome ou telefone; apenas categorias, papel e valores).
 */

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Dispara um evento GA4 (no-op seguro fora do navegador/sem gtag). */
export function track(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  const measurementId = document.documentElement.dataset.mangoraGa || GA_ID;
  if (!measurementId) return;
  if (window.gtag) window.gtag("event", event, { ...params, send_to: measurementId });
  else window.dataLayer?.push(["event", event, { ...params, send_to: measurementId }]);
}

/** Define propriedades de usuário (ex.: papel, plano, logado). */
export function setUserProperties(props: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  window.gtag?.("set", "user_properties", props);
}
