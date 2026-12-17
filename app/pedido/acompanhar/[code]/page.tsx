import type { Metadata } from "next";

import PublicOrderTracking from "@/components/public-order/PublicOrderTracking";
import { normalizePublicTracking } from "@/lib/public-order";

const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export const metadata: Metadata = {
  title: "Acompanhar pedido | Mangora",
  robots: { index: false, follow: false },
};

async function loadTracking(code: string) {
  try {
    const response = await fetch(
      `${API_URL}/public/orders/${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;
    return normalizePublicTracking(await response.json());
  } catch {
    return null;
  }
}

export default async function PublicOrderTrackingRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const tracking = await loadTracking(code);
  return <PublicOrderTracking tracking={tracking} />;
}
