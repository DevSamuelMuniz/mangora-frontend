"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { normalizePublicTracking } from "@/lib/public-order";
import type { PublicOrderTracking as Tracking } from "@/types/public-order";

// The public endpoint allows 100 requests per 15 min per IP. One active
// tracker checks at most 60 times in that window, plus an occasional refresh.
export const TRACKING_INTERVAL_MS = 15_000;

class TrackingError extends Error {
  constructor(readonly retryDelay = 30_000) {
    super("Tracking unavailable");
  }
}

export function isTerminalTracking(status?: string | null) {
  return status === "DELIVERED" || status === "CANCELLED";
}

function retryDelay(response: Response) {
  const retryAfter = response.headers.get("Retry-After");
  const retryMs = retryAfter
    ? (/^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now())
    : 60_000;
  return Math.max(60_000, Number.isFinite(retryMs) ? retryMs : 60_000);
}

export async function fetchPublicTracking(code: string, signal?: AbortSignal): Promise<Tracking | null> {
  const response = await fetch("/api/backend/public/orders/" + encodeURIComponent(code), {
    method: "GET",
    cache: "no-store",
    credentials: "omit",
    headers: { Accept: "application/json" },
    signal,
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new TrackingError(response.status === 429 ? retryDelay(response) : 30_000);
  const tracking = normalizePublicTracking(await response.json());
  if (!tracking || tracking.code.toLocaleUpperCase() !== code.trim().toLocaleUpperCase()) throw new TrackingError();
  return tracking;
}

/** Public tracking is memory-only. Never put tracking data in persistent offline storage. */
export default function usePublicOrderTracking(code: string, initial: Tracking | null, initialUnavailable = false) {
  const initialData = initialUnavailable ? undefined : initial;
  const client = useQueryClient();
  const queryKey = ["public-order-tracking", code] as const;
  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const result = await fetchPublicTracking(code, signal);
      // A transient 404 for a previously loaded order must not erase the
      // last known status or masquerade as a definitive new status.
      if (result === null && client.getQueryData<Tracking | null>(queryKey)) throw new TrackingError();
      return result;
    },
    initialData,
    staleTime: TRACKING_INTERVAL_MS,
    gcTime: 0,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: (query) => {
      if (query.state.data === null || isTerminalTracking(query.state.data?.status)) return false;
      const wait = query.state.error instanceof TrackingError ? query.state.error.retryDelay : TRACKING_INTERVAL_MS;
      return Date.now() - Math.max(query.state.dataUpdatedAt, query.state.errorUpdatedAt) >= wait;
    },
    refetchOnReconnect: (query) => {
      if (query.state.data === null || isTerminalTracking(query.state.data?.status)) return false;
      return !(query.state.error instanceof TrackingError)
        || Date.now() - query.state.errorUpdatedAt >= query.state.error.retryDelay;
    },
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      if (query.state.data === null || isTerminalTracking(query.state.data?.status)) return false;
      return query.state.error instanceof TrackingError ? query.state.error.retryDelay : query.state.error ? 30_000 : TRACKING_INTERVAL_MS;
    },
  });
}
