export type SettingsTab = "company" | "segment" | "publicLink" | "whatsapp" | "orders" | "sales" | "notifications" | "security" | "preferences";

/** Formato do papel da comanda de cozinha. */
export type KitchenPrintFormat = "THERMAL_80" | "A4";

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
  /** Impressão automática da comanda ao lançar pedido/venda (restaurante).
      Opcionais: payload antigo sem os campos = desligado, papel 80mm. */
  kitchenAutoPrint?: boolean; kitchenPrintFormat?: KitchenPrintFormat;
  /** Encomendas/pedidos programados (módulo scheduledOrders). Opcionais:
      payload antigo = impressão automática ligada, 80mm, sem restante na
      comanda e sem capacidade diária. */
  scheduledOrderAutoPrint?: boolean; scheduledOrderPrintFormat?: KitchenPrintFormat;
  scheduledOrderShowBalance?: boolean; scheduledOrderDailyCapacity?: number | null;
  /** Link público de pedido (/pedido/[slug]): ligado/desligado, boas-vindas,
      sinal %, capacidade, adicionais, opções/sabores, desvio personalizado e
      WhatsApp da loja. O `slug` acima é o endereço editável do link. */
  publicOrderConfig?: import("@/types/public-order").PublicOrderConfig | null;
  /** Entitlement por plano (link público/WhatsApp só Business+). Opcionais:
      payload antigo sem os campos = interface não trava, backend manda. */
  features?: import("@/lib/plan-features").PlanFeatures | null;
  /** Conflito legado visível: número/capacidade do JSON antigo diferentes
      da fonte única (phone / scheduledOrderDailyCapacity). */
  phoneConflict?: { registered: string | null; publicLink: string | null } | null;
  capacityConflict?: { registered: number | null; publicLink: number } | null;
  subscriptionPlan?: string | null;
  subscriptionStatus?: string | null;
};
