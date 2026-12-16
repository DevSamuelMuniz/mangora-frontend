import type { Metadata } from "next";

import KitchenBoard from "@/components/kitchen/KitchenBoard";

export const metadata: Metadata = {
  title: "Cozinha",
  description: "Fila de preparo (KDS) e comanda de cozinha do restaurante.",
};

export default function KitchenPage() {
  return <KitchenBoard />;
}
