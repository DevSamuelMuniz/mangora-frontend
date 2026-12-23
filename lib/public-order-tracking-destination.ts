/** Only a customer who explicitly opted in while opening their tracking link can
 * remember the delivery destination for the current browser tab. Never send it
 * through the public lookup, query string, or offline store. */
const PREFIX = "mangora:tracking-destination:";
export const TRACKING_DESTINATION_TTL_MS = 24 * 60 * 60 * 1000;

function key(code: string): string | null {
  const normalized = code.trim().toUpperCase();
  return /^[A-Z0-9-]{6,20}$/.test(normalized) ? PREFIX + normalized : null;
}

function getStorage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.sessionStorage; } catch { return null; }
}

type Entry = { destination: string; expiresAt: number };

function readEntry(storage: Storage, storageKey: string): Entry | null {
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Entry> | null;
    return value && typeof value.destination === "string" && value.destination.trim().length > 0 && value.destination.length <= 300
      && typeof value.expiresAt === "number" && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now()
      ? { destination: value.destination, expiresAt: value.expiresAt }
      : null;
  } catch { return null; }
}

export function getTrackingDestination(code: string): string {
  const storage = getStorage();
  const storageKey = key(code);
  if (!storage || !storageKey) return "";
  const entry = readEntry(storage, storageKey);
  if (!entry) {
    // Expired or malformed entries must not remain readable in this tab.
    try { storage.removeItem(storageKey); } catch { /* Restricted storage. */ }
  }
  return entry?.destination ?? "";
}

export function rememberTrackingDestination(code: string, address: string): void {
  const storage = getStorage();
  const storageKey = key(code);
  const destination = address.trim();
  if (!storage || !storageKey || !destination || destination.length > 300) return;
  try {
    // Discard expired entries without touching any other application data.
    for (let index = storage.length - 1; index >= 0; index--) {
      const existing = storage.key(index);
      if (existing?.startsWith(PREFIX) && !readEntry(storage, existing)) storage.removeItem(existing);
    }
    storage.setItem(storageKey, JSON.stringify({ destination, expiresAt: Date.now() + TRACKING_DESTINATION_TTL_MS } satisfies Entry));
  } catch { /* Restricted storage must never prevent tracking. */ }
}
