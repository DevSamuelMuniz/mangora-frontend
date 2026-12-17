import type { OrderStatus } from "@/types/order";

/**
 * Mesas do salão (só restaurante, módulo "tables").
 * A mesa não guarda conta própria: quem manda são os pedidos ON_SITE
 * abertos nela. Fechar a conta converte esses pedidos em venda.
 */

export type TableStatus = "FREE" | "OCCUPIED";

export type TableOpenOrder = {
  id: string;
  number: number;
  code: string;
  status: OrderStatus;
  total: number;
  customerName: string;
  createdAt: string;
  itemsCount: number;
};

export type RestaurantTable = {
  id: string;
  name: string;
  seats: number | null;
  sortOrder: number;
  active: boolean;
  status: TableStatus;
  openOrders: TableOpenOrder[];
  openTotal: number;
  /** Quando o primeiro pedido aberto entrou (null = mesa livre). */
  openedAt: string | null;
};

export type CloseTableResult = {
  table: RestaurantTable;
  orders: { id: string; number: number; code: string; total: number }[];
  total: number;
};

export type TransferTableResult = {
  moved: number;
  source: RestaurantTable;
  target: RestaurantTable;
};
