import { describe, expect, it } from "vitest";
import { isStartTrial, resolvePlanFeatures } from "./plan-features";

describe("resolvePlanFeatures", () => {
  it("features do backend mandam (inclusive override)", () => {
    expect(resolvePlanFeatures({ features: { publicOrderLink: true, whatsapp: true }, subscriptionPlan: "START" }))
      .toEqual({ publicOrderLink: true, whatsapp: true });
    expect(resolvePlanFeatures({ features: { publicOrderLink: false, whatsapp: false }, subscriptionPlan: "BUSINESS" }))
      .toEqual({ publicOrderLink: false, whatsapp: false });
  });

  it("sem features, cai no plano: Start/Free sem, Business para cima com", () => {
    expect(resolvePlanFeatures({ subscriptionPlan: "START" })).toEqual({ publicOrderLink: false, whatsapp: false });
    expect(resolvePlanFeatures({ subscriptionPlan: "FREE" })).toEqual({ publicOrderLink: false, whatsapp: false });
    expect(resolvePlanFeatures({ subscriptionPlan: "BUSINESS" })).toEqual({ publicOrderLink: true, whatsapp: true });
    expect(resolvePlanFeatures({ subscriptionPlan: "PREMIUM" })).toEqual({ publicOrderLink: true, whatsapp: true });
    expect(resolvePlanFeatures({ subscriptionPlan: "ENTERPRISE" })).toEqual({ publicOrderLink: true, whatsapp: true });
  });

  it("sem features e sem plano: desconhecido, não trava nem quebra", () => {
    expect(resolvePlanFeatures({})).toBeNull();
    expect(resolvePlanFeatures(null)).toBeNull();
    expect(resolvePlanFeatures(undefined)).toBeNull();
    expect(resolvePlanFeatures({ features: {} })).toBeNull();
  });

  it("features parcial completa pelo plano", () => {
    expect(resolvePlanFeatures({ features: { whatsapp: false }, subscriptionPlan: "BUSINESS" }))
      .toEqual({ publicOrderLink: true, whatsapp: false });
  });
});

describe("isStartTrial", () => {
  it("só trial Start/Free", () => {
    expect(isStartTrial({ subscriptionPlan: "START", subscriptionStatus: "TRIAL" })).toBe(true);
    expect(isStartTrial({ subscriptionPlan: "BUSINESS", subscriptionStatus: "TRIAL" })).toBe(false);
    expect(isStartTrial({ subscriptionPlan: "START", subscriptionStatus: "ACTIVE" })).toBe(false);
    expect(isStartTrial(null)).toBe(false);
  });
});
