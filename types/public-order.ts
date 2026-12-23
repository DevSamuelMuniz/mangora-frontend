/**
 * Link público de pedido por loja (`/pedido/[slug]`, sem login).
 *
 * Contrato com o backend:
 * - GET  /public/stores/:slug        -> PublicStorePageData
 * - POST /public/stores/:slug/orders -> PublicOrderConfirmation
 * - GET  /public/orders/:code        -> PublicOrderTracking
 * - Config do dono nas settings da empresa: `publicOrderConfig` + `slug`.
 *
 * Nada de catálogo fixo no frontend: itens, opções/sabores, adicionais,
 * textos e sinal vêm da loja (editáveis pelo dono). Sem pagamento online e
 * sem WhatsApp automático: o pedido é enviado para a loja confirmar e o
 * cliente pode abrir o WhatsApp da loja com a mensagem já pronta.
 */

export type PublicOrderFulfillment = "DELIVERY" | "PICKUP" | "ON_SITE";

export type PublicOrderItemOption = {
  id: string;
  label: string;
  priceDelta: number;
  /** Grupo da pergunta (ex.: "Sabor", "Adicionais", "Topo"). */
  group?: string | null;
};

export type PublicOrderItem = {
  id: string;
  name: string;
  description?: string | null;
  priceOnRequest?: boolean;
  price: number;
  imageUrl?: string | null;
  category?: string | null;
  /** PRODUCT | SERVICE | KIT | ... (livre, definido pelo backend/loja). */
  kind?: string | null;
  options: PublicOrderItemOption[];
};

export type PublicOrderAddon = {
  id: string;
  label: string;
  price: number;
};

export type PublicOrderQuestionType = "text" | "single" | "multi" | "number" | "boolean" | "date";
export type PublicOrderQuestionScope = { eventTypes: string[]; categories: string[]; itemIds: string[] };
export type PublicOrderQuestion = {
  id: string;
  label: string;
  type: PublicOrderQuestionType;
  required: boolean;
  options: string[];
  helpText: string | null;
  showWhen?: { questionId: string; values: string[] };
  appliesTo: PublicOrderQuestionScope;
};
export type PublicOrderQuestionAnswer = string | number | boolean | string[] | null;

export type PublicOrderConfig = {
  enabled: boolean;
  welcomeMessage?: string | null;
  /** Percentual de sinal sugerido (0–100). */
  depositPercent?: number | null;
  /** Texto do desvio "personalizado/casamento: fale com um atendente". */
  personalizedRedirectText?: string | null;
  capacityPerDay?: number | null;
  /** Só na config do dono (settings): adicionais editáveis da loja. */
  addons?: PublicOrderAddon[];
  /** Só na config do dono: opções/sabores editáveis (por item/categoria). */
  itemOptions?: PublicOrderConfigItemOption[];
  /** Só na config do dono: WhatsApp que recebe o cliente. */
  whatsappNumber?: string | null;
  /** Explicit opt-in: address publicly disclosed for Maps; not the company registration address. */
  publicLocationAddress?: string | null;
  /** null/default: all eligible catalog items; []: none; ids are enforced by API. */
  visibleItemIds?: string[] | null;
  questions?: PublicOrderQuestion[];
  cakeDetailItemIds?: string[] | null;
  scheduleMode?: "AUTO" | "OPTIONAL" | "REQUIRED" | "HIDDEN";
  fulfillmentOptions?: PublicOrderFulfillment[] | null;
};

export type PublicOrderConfigItemOption = PublicOrderItemOption & {
  /** Aplica só neste item (opcional). */
  itemId?: string | null;
  /** Aplica nesta categoria (opcional). Sem item/categoria = todos. */
  category?: string | null;
  [extra: string]: unknown;
};

export type PublicStoreInfo = {
  name: string;
  slug: string;
  segment?: string | null;
  logoUrl?: string | null;
  /** Número para o botão "abrir WhatsApp" (nunca exibido como texto). */
  whatsapp?: string | null;
  /** Optional address the store owner explicitly published for Maps. */
  address?: string | null;
};

export type PublicStorePageData = {
  store: PublicStoreInfo;
  config: PublicOrderConfig;
  items: PublicOrderItem[];
  addons: PublicOrderAddon[];
};

/** Respostas estruturadas do fluxo guiado (perguntas condicionais). */
export type PublicOrderAnswers = {
  eventType?: string | null;
  guestsCount?: number | null;
  cakeFloors?: string | null;
  cakeSize?: string | null;
  flavors?: string | null;
  fillings?: string | null;
  colorsTheme?: string | null;
  nameOnCake?: string | null;
  childGender?: string | null;
  wantsSweets?: boolean | null;
  inspirationPhotoUrl?: string | null;
  inspiration?: string | null;
  personalized?: boolean | null;
  professionalPreference?: string | null;
  deviceProblem?: string | null;
  [extra: string]: unknown;
};

export type PublicOrderItemInput = {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  options: { label: string; priceDelta: number }[];
  notes?: string | null;
};

export type PublicOrderInput = {
  customerName: string;
  customerPhone: string;
  items: PublicOrderItemInput[];
  addons: { label: string; price: number; quantity: number }[];
  scheduledFor?: string | null;
  fulfillment: PublicOrderFulfillment;
  address?: string | null;
  notes?: string | null;
  guestsCount?: number | null;
  eventType?: string | null;
  inspirationPhotoUrl?: string | null;
  wantsSweets?: boolean | null;
  /** Respostas estruturadas; o backend deriva a necessidade de atendimento humano. */
  answers?: PublicOrderAnswers;
};

export type PublicOrderConfirmation = {
  code: string;
  total: number;
  depositAmount: number;
  remaining: number;
  status: string;
  whatsappUrl?: string | null;
  needsHumanConversation?: boolean | null;
  priceOnRequest?: boolean;
};

export type PublicOrderTracking = {
  code: string;
  status: string;
  storeName?: string | null;
  storeSlug?: string | null;
  /** Optional, explicitly published store address; never the customer address. */
  storeAddress?: string | null;
  whatsapp?: string | null;
  whatsappUrl?: string | null;
  items: { name: string; quantity: number; unitPrice?: number | null; notes?: string | null }[];
  total: number;
  depositAmount: number;
  remaining: number;
  scheduledFor?: string | null;
  fulfillment?: PublicOrderFulfillment | string | null;
  customerName?: string | null;
  needsHumanConversation?: boolean | null;
  priceOnRequest?: boolean;
};
