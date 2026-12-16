import { MonitorSmartphone, Pizza, Scissors, Shirt, ShoppingBasket, type LucideIcon } from "lucide-react";
import type { SegmentKey } from "@/lib/segments";

/** Ícone de apoio por segmento. A marca Mangora não muda; muda o tempero. */
export const SEGMENT_ICONS: Record<SegmentKey, LucideIcon> = {
  RESTAURANT: Pizza,
  BEAUTY: Scissors,
  TECHNICAL_SERVICE: MonitorSmartphone,
  FASHION: Shirt,
  MARKET: ShoppingBasket,
};
