export type MembershipRole =
  | "OWNER"
  | "ADMIN"
  | "MANAGER"
  | "CASHIER"
  | "SELLER"
  | "EMPLOYEE";

export type AuthSession = {
  sessionId: string;
  expiresAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    country: string | null;
    locale: string | null;
    preferredCurrency: string | null;
    timezone: string | null;
  };
  membership: {
    id: string;
    role: MembershipRole;
  };
  company: {
    id: string;
    tradeName: string;
    slug: string;
    segment: string;
    /** Segmento canônico do preset; é ele que manda em menu/início/vocabulário. */
    presetSegment?: string;
    /** Módulos efetivos da loja (ver lib/segments). */
    modules?: import("@/lib/segments").RawModules;
    moduleOverrides?: Record<string, boolean>;
    status: "ACTIVE" | "SUSPENDED";
    country: string;
    locale: string;
    preferredCurrency: string;
    timezone: string;
    subscriptionPlan: "FREE" | "START" | "BUSINESS" | "PREMIUM" | "ENTERPRISE";
    subscriptionStatus: "TRIAL" | "PENDING" | "ACTIVE" | "PAST_DUE" | "CANCELLED";
    trialEndsAt: string | null;
    billingDueAt: string | null;
    /** Entitlement por plano (link público/WhatsApp só Business+). */
    features?: import("@/lib/plan-features").PlanFeatures | null;
    trialDaysRemaining: number;
    trialExpired: boolean;
    accessBlocked: boolean;
    enforcement?: { blocked: boolean; blockAt: string | null };
  };
  security: {
    emailVerified: boolean;
    mfaEnabled: boolean;
    mfaVerified: boolean;
    mfaRequired: boolean;
    nextStep: "email" | "enroll" | "mfa" | null;
  };
};

export const roleLabels: Record<MembershipRole, string> = {
  OWNER: "Proprietário",
  ADMIN: "Administrador",
  MANAGER: "Gerente",
  CASHIER: "Operador de caixa",
  SELLER: "Vendedor",
  EMPLOYEE: "Funcionário",
};
