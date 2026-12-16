import type { FulfillmentMethod, Order } from "@/types/order";

/**
 * Lógica pura do tipo de pedido (Fase 1B): balcão, retirada, delivery e
 * mesa/comanda. Espelha as regras do backend (order-fulfillment.ts) para a
 * tela validar antes de enviar e mostrar o total com taxa; o backend
 * continua sendo a fonte da verdade.
 */

export type OrderFulfillmentForm = {
  fulfillment: FulfillmentMethod;
  deliveryFee: number;
  changeFor: number | null;
  tableLabel: string;
  deliveryStreet: string;
  deliveryDistrict: string;
};

/** Total = subtotal - desconto + taxa (taxa só no delivery). Em reais, 2 casas. */
export function computeOrderTotal(
  subtotal: number,
  discount: number,
  fulfillment: FulfillmentMethod,
  deliveryFee: number,
): number {
  const feeCents = fulfillment === "DELIVERY" ? Math.round(deliveryFee * 100) : 0;
  return (Math.round(subtotal * 100) - Math.round(discount * 100) + feeCents) / 100;
}

/** Mensagem de erro em pt-BR ou null quando o atendimento está válido. */
export function validateOrderFulfillment(form: OrderFulfillmentForm, total: number): string | null {
  if (form.fulfillment === "ON_SITE" && !form.tableLabel.trim()) {
    return "Informe a mesa ou comanda do pedido.";
  }
  if (form.fulfillment === "DELIVERY") {
    if (!form.deliveryStreet.trim() || !form.deliveryDistrict.trim()) {
      return "Pedido delivery exige rua e bairro de entrega.";
    }
    if (!Number.isFinite(form.deliveryFee) || form.deliveryFee < 0) {
      return "A taxa de entrega não pode ser negativa.";
    }
  }
  if (form.changeFor !== null && form.changeFor < total) {
    return "O troco para deve ser maior ou igual ao total do pedido.";
  }
  return null;
}

/** Aceita "7,50", "7.50" e vazio (0). */
export function parseMoneyInput(value: string): number {
  const trimmed = value.trim();
  const normalized = trimmed.includes(",")
    ? trimmed.replace(/\./g, "").replace(",", ".")
    : trimmed;
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

type AddressFields = Pick<
  Order,
  "deliveryStreet" | "deliveryNumber" | "deliveryDistrict" | "deliveryCity" | "deliveryReference"
>;

/** Endereço de entrega em uma linha, ou null quando não há snapshot. */
export function formatDeliveryAddress(order: AddressFields): string | null {
  if (!order.deliveryStreet) return null;
  const street = order.deliveryNumber
    ? `${order.deliveryStreet}, ${order.deliveryNumber}`
    : order.deliveryStreet;
  const parts = [street, order.deliveryDistrict, order.deliveryCity].filter(Boolean);
  const reference = order.deliveryReference ? ` (${order.deliveryReference})` : "";
  return `${parts.join(" - ")}${reference}`;
}

/** Detalhe curto do atendimento para a lista: mesa, endereço ou motoboy. */
export function orderFulfillmentDetail(order: Order): string | null {
  if (order.fulfillment === "ON_SITE") return order.tableLabel ?? null;
  if (order.fulfillment === "DELIVERY") return formatDeliveryAddress(order);
  return null;
}
