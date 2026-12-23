/** Authentication, administrative secrets and live status transitions must never enter offline storage. */
export function isSensitivePath(path: string): boolean {
  const pathname = path.split(/[?#]/)[0].toLowerCase();
  return /^\/(auth|system-admin|subscription|employees|companies)(\/|$)/.test(pathname)
    || /^\/public\/(?:stores\/[^/]+\/orders|orders)(\/|$)/.test(pathname)
    || /^\/(?:orders|scheduled-orders)\/[^/]+\/status\/?$/.test(pathname);
}

/** Manual catalog/inventory changes require a live server authorization. */
export function requiresOnlineOperationAuthorization(path: string): boolean {
  const pathname = path.split(/[?#]/)[0].toLowerCase().replace(/\/+$/, "");
  return /^\/(products|stock|inventory|batches)(\/|$)/.test(pathname)
    || pathname === "/data-transfer/products/import"
    || /^\/purchases\/[^/]+\/receive\/?$/.test(pathname);
}
