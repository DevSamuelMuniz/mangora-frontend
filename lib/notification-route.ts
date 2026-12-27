/**
 * Rota de destino de uma notificação do sininho.
 *
 * Contrato resiliente: o backend está criando tipo/rota próprios para pedido
 * do link público. Aceitamos, nesta ordem: rota interna explícita
 * (href/link/url/route/path/actionUrl, inclusive dentro de metadata/data),
 * tipo de pedido público/programado, e — para notificações antigas INFO de
 * pedido do link — o texto do aviso. Sem nada disso, vale o mapa conhecido
 * e INFO continua indo para o dashboard.
 */
export type NotificationLike = {
  type?: string | null;
  title?: string | null;
  description?: string | null;
  href?: string | null;
  link?: string | null;
  url?: string | null;
  route?: string | null;
  path?: string | null;
  actionUrl?: string | null;
  metadata?: Record<string, unknown> | null;
  data?: Record<string, unknown> | null;
};

const KNOWN_ROUTES: Record<string, string> = {
  LOW_STOCK: "/estoque",
  OVERDUE_ACCOUNT: "/financeiro",
  SECURITY: "/configuracao",
  SUMMARY: "/relatorios",
  INFO: "/dashboard",
};

function explicitRoute(notification: NotificationLike): string | null {
  const candidates: unknown[] = [
    notification.href,
    notification.link,
    notification.url,
    notification.route,
    notification.path,
    notification.actionUrl,
    notification.metadata?.href,
    notification.metadata?.link,
    notification.metadata?.url,
    notification.metadata?.route,
    notification.metadata?.path,
    notification.data?.href,
    notification.data?.link,
    notification.data?.url,
    notification.data?.route,
    notification.data?.path,
  ];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const value = candidate.trim();
    // Só rota interna; link externo nunca vira navegação do sininho.
    if (!value.startsWith("/") || value.startsWith("//")) continue;
    if (/encomendas|scheduled|public[-_]?order/i.test(value)) return "/encomendas";
    return value;
  }
  return null;
}

export function isPublicOrderNotification(notification: NotificationLike): boolean {
  const type = (notification.type ?? "").toUpperCase();
  if (type.includes("PUBLIC_ORDER") || type.includes("SCHEDULED_ORDER")) return true;
  const route = explicitRoute(notification);
  if (route === "/encomendas") return true;
  // Notificação antiga (INFO) de pedido/orçamento que chegou pelo link.
  const text = `${notification.title ?? ""} ${notification.description ?? ""}`;
  return /link p[úu]blico|public link|enlace p[úu]blico|pedido pelo link|or[çc]amento pelo link|novo pedido.*link|encomenda/i.test(text);
}

export function notificationHref(notification: NotificationLike): string {
  if (isPublicOrderNotification(notification)) return "/encomendas";
  const route = explicitRoute(notification);
  if (route) return route;
  return KNOWN_ROUTES[(notification.type ?? "").toUpperCase()] ?? "/dashboard";
}
