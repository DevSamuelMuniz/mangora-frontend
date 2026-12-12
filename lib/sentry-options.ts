/**
 * Opções do Sentry compartilhadas (client/server/edge).
 * Sem DSN retorna null: Sentry desligado e build/runtime sem alteração.
 * Nunca envia dados pessoais por padrão (sendDefaultPii: false).
 */
export function buildSentryOptions(dsn: string | undefined) {
  const trimmed = dsn?.trim();
  if (!trimmed) return null;
  return {
    dsn: trimmed,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV || "development",
    tracesSampleRate: 0,
    sendDefaultPii: false,
  } as const;
}
