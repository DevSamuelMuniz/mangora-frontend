import type { PizzaCompositionSnapshot } from "@/types/pizza-builder";

export type OrderStatus = "NEW" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
export type OrderChannel = "COUNTER" | "ONLINE" | "WHATSAPP" | "PHONE";
export type FulfillmentMethod = "COUNTER" | "PICKUP" | "DELIVERY" | "ON_SITE";

export type OrderItem = {
  id: string; orderId: string; productId: string | null; productName: string; sku: string;
  quantity: number; unitPrice: number; subtotal: number; trackStock: boolean;
  composition?: PizzaCompositionSnapshot | null;
};

export type Order = {
  id: string; companyId: string; customerId: string | null; number: number; code: string;
  status: OrderStatus; channel: OrderChannel; fulfillment: FulfillmentMethod; customerName: string;
  customerPhone: string | null;
  createdByName: string; scheduledAt: string; subtotal: number; discount: number; total: number;
  /** Fase 1B: mesa/comanda, taxa, snapshot de endereço, troco e motoboy.
      Opcionais no tipo para payload antigo/mock não quebrar; a API atual
      sempre envia (deliveryFee número, demais string|null, changeFor número|null). */
  tableLabel?: string | null;
  /** Mesa cadastrada do salão (módulo tables); tableLabel guarda o nome dela. */
  tableId?: string | null; table?: { id: string; name: string } | null;
  deliveryFee?: number;
  deliveryStreet?: string | null; deliveryNumber?: string | null;
  deliveryDistrict?: string | null; deliveryCity?: string | null;
  deliveryReference?: string | null; changeFor?: number | null;
  courierName?: string | null;
  notes: string | null; completedAt: string | null; cancelledAt: string | null;
  cancelReason: string | null; createdAt: string; updatedAt: string; items: OrderItem[];
  sale: { id: string; number: number; code: string; total: number; status: string } | null;
};

export const orderStatusLabels: Record<OrderStatus, string> = { NEW: "Novo", PREPARING: "Em preparação", READY: "Pronto", COMPLETED: "Concluído", CANCELLED: "Cancelado" };
export const orderChannelLabels: Record<OrderChannel, string> = { COUNTER: "Balcão", ONLINE: "Online", WHATSAPP: "WhatsApp", PHONE: "Telefone" };
export const fulfillmentLabels: Record<FulfillmentMethod, string> = { COUNTER: "Balcão", PICKUP: "Retirada", DELIVERY: "Delivery", ON_SITE: "Mesa/comanda" };
