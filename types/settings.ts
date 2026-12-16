export type SettingsTab = "company" | "preferences" | "sales" | "notifications" | "security";

export type CompanySettings = {
  id: string; tradeName: string; legalName: string | null; slug: string; segment: string; presetSegment?: string; modules?: import("@/lib/segments").RawModules; moduleOverrides?: Record<string, boolean>;
  email: string | null; phone: string | null; document: string | null; postalCode: string | null;
  street: string | null; number: string | null; city: string | null; state: string | null;
  timezone: string; defaultPayment: "PIX" | "CASH" | "DEBIT_CARD" | "CREDIT_CARD" | "BOLETO";
  maximumDiscount: number; requireCustomer: boolean; allowPendingSales: boolean; allowNegativeStock: boolean;
  lowStockNotification: boolean; overdueAccountNotification: boolean; saleNotification: boolean;
  summaryEmail: string | null; summaryFrequency: "daily" | "weekly" | "disabled";
  /** Relatório financeiro do mês fechado enviado por e-mail no fim do mês. */
  monthlyReportEnabled: boolean; monthlyReportEmail: string | null;
  requirePasswordForRecords: boolean; requirePasswordForStock: boolean; requirePasswordForSaleReturns: boolean;
  sessionTimeout: number; loginAttempts: number; status: "ACTIVE" | "SUSPENDED";
};
