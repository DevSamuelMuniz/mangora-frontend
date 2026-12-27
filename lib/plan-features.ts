/**
 * Entitlement por plano (decisão 27/12/2026): link público de
 * pedido/orçamento e tudo de WhatsApp só do Business para cima; Start sem,
 * corte imediato. A trava real é o backend (API pública responde 404 sem
 * entitlement); aqui é só o cadeado/CTA da interface.
 *
 * Contrato: a sessão/present da empresa expõe
 * `features: { publicOrderLink: boolean, whatsapp: boolean }`.
 * Ausência do campo (payload antigo): cai no plano, se houver
 * `subscriptionPlan`; sem nenhum dos dois, retorna null (desconhecido —
 * não trava a tela nem quebra; o backend continua mandando).
 */
export type PlanFeatures = {
  publicOrderLink: boolean;
  whatsapp: boolean;
};

export type PlanFeatureSource = {
  features?: Partial<PlanFeatures> | null;
  subscriptionPlan?: string | null;
  subscriptionStatus?: string | null;
} | null | undefined;

const BUSINESS_UP = new Set(["BUSINESS", "PREMIUM", "ENTERPRISE"]);

export function resolvePlanFeatures(source: PlanFeatureSource): PlanFeatures | null {
  if (!source) return null;
  const features = source.features;
  if (features && (typeof features.publicOrderLink === "boolean" || typeof features.whatsapp === "boolean")) {
    const planFallback = source.subscriptionPlan
      ? BUSINESS_UP.has(source.subscriptionPlan.toUpperCase())
      : null;
    return {
      publicOrderLink: typeof features.publicOrderLink === "boolean" ? features.publicOrderLink : (planFallback ?? true),
      whatsapp: typeof features.whatsapp === "boolean" ? features.whatsapp : (planFallback ?? true),
    };
  }
  if (source.subscriptionPlan) {
    const allowed = BUSINESS_UP.has(source.subscriptionPlan.toUpperCase());
    return { publicOrderLink: allowed, whatsapp: allowed };
  }
  return null;
}

/** Trial no Start: CTA oferece trocar o trial para Business sem prorrogar. */
export function isStartTrial(source: PlanFeatureSource): boolean {
  if (!source) return false;
  const plan = (source.subscriptionPlan ?? "").toUpperCase();
  return source.subscriptionStatus?.toUpperCase() === "TRIAL" && (plan === "START" || plan === "FREE");
}
