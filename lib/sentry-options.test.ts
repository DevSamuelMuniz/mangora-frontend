import { describe, expect, it } from "vitest";
import { buildSentryOptions } from "./sentry-options";

describe("buildSentryOptions", () => {
  it("sem DSN retorna null (Sentry desligado)", () => {
    expect(buildSentryOptions(undefined)).toBeNull();
    expect(buildSentryOptions("  ")).toBeNull();
  });
  it("com DSN não envia PII por padrão", () => {
    const options = buildSentryOptions("https://examplePublicKey@o0.ingest.sentry.io/0");
    expect(options?.sendDefaultPii).toBe(false);
    expect(options?.tracesSampleRate).toBe(0);
  });
});
