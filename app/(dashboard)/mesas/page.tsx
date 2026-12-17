import type { Metadata } from "next";

import TablesBoard from "@/components/tables/TablesBoard";

export const metadata: Metadata = {
  title: "Mesas",
  description: "Mesas do salão, conta por mesa e comanda de cozinha do restaurante.",
};

export default function TablesPage() {
  return <TablesBoard />;
}
