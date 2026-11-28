/** Presentation presets. Server permissions and subscription limits remain authoritative. */
export const businessSegments = ["RETAIL", "CLOTHING", "MARKET", "RESTAURANT", "SNACK_BAR", "BAKERY", "SALON", "BARBERSHOP", "TECHNICAL_ASSISTANCE", "SERVICE_PROVIDER", "OTHER"] as const;
export type BusinessSegment = typeof businessSegments[number];
export type BusinessModule = "sales" | "cash" | "orders" | "products" | "services" | "categories" | "labels" | "stock" | "transfers" | "inventory" | "batches" | "purchases" | "suppliers" | "customers" | "finance" | "reports" | "data" | "ai" | "log";
type BusinessProfile = { modules: readonly BusinessModule[]; shortcuts: readonly BusinessModule[] };
const common: BusinessModule[] = ["sales", "cash", "orders", "categories", "customers", "finance", "reports", "data", "ai", "log"];
const retail: BusinessModule[] = [...common, "products", "labels", "stock", "transfers", "inventory", "purchases", "suppliers"];
const food: BusinessProfile = { modules: [...retail, "batches"], shortcuts: ["stock", "batches", "purchases", "inventory"] };
const service: BusinessProfile = { modules: [...common, "services", "products"], shortcuts: ["services", "customers", "orders", "finance"] };
const profiles: Record<BusinessSegment, BusinessProfile> = {
  RETAIL: { modules: retail, shortcuts: ["products", "stock", "labels", "purchases"] },
  CLOTHING: { modules: retail, shortcuts: ["products", "labels", "inventory", "customers"] },
  MARKET: food, RESTAURANT: food, SNACK_BAR: food, BAKERY: food,
  SALON: service, BARBERSHOP: service, SERVICE_PROVIDER: service,
  TECHNICAL_ASSISTANCE: { modules: [...retail, "services"], shortcuts: ["services", "orders", "stock", "customers"] },
  OTHER: { modules: [...retail, "services", "batches"], shortcuts: ["products", "services", "customers", "finance"] },
};
export function normalizeBusinessSegment(segment: string): BusinessSegment {
  return businessSegments.includes(segment as BusinessSegment) ? segment as BusinessSegment : "OTHER";
}
export function getBusinessProfile(segment: string): BusinessProfile {
  return profiles[normalizeBusinessSegment(segment)];
}
