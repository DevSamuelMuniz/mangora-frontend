// Isolated test transport: use an HTTPS-shaped configured API without changing production validation.
const originalFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("https://mangora-fixture.invalid/")) {
    const target = new URL(url); target.protocol = "http:"; target.hostname = "127.0.0.1"; target.port = "4181";
    return originalFetch(target, init);
  }
  return originalFetch(input, init);
};
