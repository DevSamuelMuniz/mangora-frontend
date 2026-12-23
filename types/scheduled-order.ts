/**
 * Encomendas / pedidos programados (módulo geral `scheduledOrders`, todos
 * os segmentos; preset ligado no restaurante, ligável nos demais).
 * Contrato do backend: /scheduled-orders (+ /agenda, /:id/status,
 * /:id/checklist). Sinal pago e restante são do pedido, não da comanda.
 */

export type ScheduledOrderStatus =
  | "QUOTE"
  | "CONFIRMED"
  | "IN_PRODUCTION"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

export type ScheduledOrderFulfillment = "DELIVERY" | "PICKUP" | "ON_SITE";

export type ScheduledOrderItem = {
  id: string;
  productId?: string | null;
  description: string;
  variation?: string | null;
  quantity: number;
  unitPrice: number;
  notes?: string | null;
};

export type ScheduledOrderChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  assigneeId?: string | null;
};

export type ScheduledOrder = {
  id: string;
  code: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  scheduledFor: string;
  fulfillment: ScheduledOrderFulfillment;
  deliveryAddress?: string | null;
  status: ScheduledOrderStatus;
  total: number;
  depositPaid: number;
  balanceDue: number;
  notes?: string | null;
  assigneeId?: string | null;
  checklist: ScheduledOrderChecklistItem[];
  items: ScheduledOrderItem[];
  /** Só na resposta do POST quando o dia passa da capacidade configurada. */
  capacityWarning?: string | boolean | null;
  /** Origem do pedido (ex.: PUBLIC_LINK quando veio do link público). */
  source?: string | null;
  origin?: string | null;
  /** Fluxo guiado do link público: respostas e desvio para conversa humana. */
  answers?: import("@/types/public-order").PublicOrderAnswers | null;
  publicAnswers?: import("@/types/public-order").PublicOrderAnswers | null;
  needsHumanConversation?: boolean | null;
  priceOnRequest?: boolean;
  priceReviewPending?: boolean;
};

export type ScheduledOrderAgendaDay = {
  date: string;
  count: number;
  overloaded: boolean;
  orders: ScheduledOrder[];
};

export type ScheduledOrderAgenda = {
  capacity: number | null;
  days: ScheduledOrderAgendaDay[];
};

export type ScheduledOrderItemInput = {
  productId?: string | null;
  description: string;
  variation?: string | null;
  quantity: number;
  unitPrice: number;
  notes?: string | null;
};

export type ScheduledOrderInput = {
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  scheduledFor: string;
  fulfillment: ScheduledOrderFulfillment;
  deliveryAddress?: string | null;
  status?: ScheduledOrderStatus;
  total: number;
  depositPaid: number;
  notes?: string | null;
  assigneeId?: string | null;
  checklist: ScheduledOrderChecklistItem[];
  items: ScheduledOrderItemInput[];
};
