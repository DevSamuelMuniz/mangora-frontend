import type { Metadata } from "next";

import PublicOrderTracking from "@/components/public-order/PublicOrderTracking";
import { normalizePublicTracking } from "@/lib/public-order";

const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "https://api.mangora.com.br/api";

export const metadata: Metadata = {
  title: "Acompanhar pedido | Mangora",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function loadTracking(code: string) {
  try {
    const response = await fetch(
      `${API_URL}/public/orders/${encodeURIComponent(code)}`,
      { cache: "no-store", signal: AbortSignal.timeout(8_000) },
    );
    if (response.status === 404) return { tracking: null, unavailable: false };
    if (!response.ok) return { tracking: null, unavailable: true };
    const tracking = normalizePublicTracking(await response.json());
    if (!tracking || tracking.code.toUpperCase() !== code.trim().toUpperCase()) {
      return { tracking: null, unavailable: true };
    }
    return { tracking, unavailable: false };
  } catch {
    return { tracking: null, unavailable: true };
  }
}

export default async function PublicOrderTrackingRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const { tracking, unavailable } = await loadTracking(code);
  return <PublicOrderTracking key={code} code={code} tracking={tracking} initialUnavailable={unavailable} />;
}
