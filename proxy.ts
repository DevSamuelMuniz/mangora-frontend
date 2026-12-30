import { isGuidePath } from "@/lib/guides";
import { NextResponse, type NextRequest } from "next/server";

import { LOCALE_COOKIE } from "@/i18n/config";
import { splitLocalePrefix } from "@/i18n/urls";
import { geoFromHeaders, geoHeaders } from "@/lib/regional/geo";
import { isPublicMarketingPath } from "@/lib/seo";

/** Keep public locale URLs on their real app routes, including behind an HTTP origin with HTTPS at the edge. */
export function proxy(request: NextRequest) {
  const geo = geoFromHeaders((name) => request.headers.get(name));
  const { locale, pathname } = splitLocalePrefix(request.nextUrl.pathname);

  const headers = new Headers(request.headers);
  headers.delete("x-mangora-public-locale");
  headers.delete("x-mangora-locale");
  headers.delete("x-mangora-public-landing");
  for (const [name, value] of Object.entries(geoHeaders(geo))) headers.set(name, value);
  const publicPage = isPublicMarketingPath(pathname);
  if (publicPage) headers.set("x-mangora-public-locale", locale ?? "pt-BR");
  if (pathname === "/") headers.set("x-mangora-public-landing", "1");

  const guide = isGuidePath(pathname);
  const destination = request.nextUrl.clone();
  destination.pathname = pathname;
  const response = locale && (!publicPage || guide)
    ? NextResponse.redirect(destination, guide ? 308 : 307)
    : NextResponse.next({ request: { headers } });

  if (!publicPage && !pathname.startsWith("/loja/") && !pathname.startsWith("/pedido/") && !pathname.startsWith("/opengraph-image")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  if (!locale) return response;
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
  });
  return response;
}

export const config = {
  // Páginas (inclui raiz, área logada e prefixos de idioma) — sem assets, API, _next e arquivos estáticos.
  matcher: ["/((?!_next/|api/|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|txt|xml|json|js|css|woff2?|ttf|map)$).*)"],
};
