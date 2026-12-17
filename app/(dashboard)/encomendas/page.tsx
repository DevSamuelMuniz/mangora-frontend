import type { Metadata } from "next";

import ScheduledOrdersBoard from "@/components/scheduled-orders/ScheduledOrdersBoard";

export const metadata: Metadata = {
  title: "Encomendas",
  description:
    "Agenda de encomendas e pedidos programados com sinal, restante, checklist e comanda.",
};

export default function ScheduledOrdersPage() {
  return <ScheduledOrdersBoard />;
}
