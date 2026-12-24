import { normalizePublicQuestions } from "@/lib/public-order-questions";
import { normalizeSegment, type SegmentKey } from "@/lib/segments";
import { whatsappUrl } from "@/lib/scheduled-orders";
import type {
  PublicOrderAddon,
  PublicOrderAnswers,
  PublicOrderConfig,
  PublicOrderItem,
  PublicOrderTracking,
  PublicStorePageData,
} from "@/types/public-order";

/**
 * Lógica pura do link público de pedido: vocabulário por segmento, fluxo
 * guiado progressivo (tipo -> perguntas condicionais -> dados -> revisão),
 * carrinho com sinal/restante ao vivo e resumo pronto para o WhatsApp.
 * Catálogo, opções e textos vêm sempre da loja — nada fixo aqui.
 */

/** Cara do fluxo público. Confeitaria é um recorte do restaurante. */
export type PublicOrderKind =
  | "RESTAURANT"
  | "CONFECTIONERY"
  | "BEAUTY"
  | "TECHNICAL_SERVICE"
  | "FASHION"
  | "MARKET";

export function publicOrderKind(segment: string | null | undefined, storeName?: string | null): PublicOrderKind {
  const raw = (segment ?? "").trim().toUpperCase();
  if (
    /CONFEIT|CONFECTION|CAKE|BAKERY|DOCE|SWEET|BOLOS|PADARIA/.test(raw)
  ) {
    return "CONFECTIONERY";
  }
  const key: SegmentKey = normalizeSegment(raw);
  // Confectionery units use the RESTAURANT preset on the backend. A shop
  // explicitly named bakery/confectionery has the appropriate public journey.
  if (key === "RESTAURANT" && /CONFEIT|CONFECTION|CAKES|BOLOS|PADARIA/.test((storeName??"").toUpperCase())) return "CONFECTIONERY";
  return key;
}

export type PublicOrderVocabulary = {
  /** Título da vitrine (Cardápio, Kits e encomendas, Serviços...). */
  catalog: string;
  /** Como chamar um item (prato, kit, serviço, peça, produto). */
  item: string;
  /** Verbo do CTA de adicionar. */
  add: string;
  /** Título do passo de detalhes. */
  details: string;
  /** Rótulo da data/hora pedida. */
  when: string;
  /** Entrega/retirada/no local fazem sentido neste segmento? */
  fulfillments: ("DELIVERY" | "PICKUP" | "ON_SITE")[];
  /** Data/hora é obrigatória para fechar (encomenda/agendamento)? */
  whenRequired: boolean;
};

const VOCABULARY: Record<PublicOrderKind, PublicOrderVocabulary> = {
  RESTAURANT: {
    catalog: "Cardápio",
    item: "item do cardápio",
    add: "Adicionar",
    details: "Para quando é o pedido?",
    when: "Data e hora do pedido",
    fulfillments: ["DELIVERY", "PICKUP", "ON_SITE"],
    whenRequired: false,
  },
  CONFECTIONERY: {
    catalog: "Kits e encomendas",
    item: "kit",
    add: "Quero este",
    details: "Detalhes da sua encomenda",
    when: "Data e hora do evento/entrega",
    fulfillments: ["DELIVERY", "PICKUP"],
    whenRequired: true,
  },
  BEAUTY: {
    catalog: "Serviços",
    item: "serviço",
    add: "Escolher",
    details: "Seu horário",
    when: "Dia e horário que você prefere",
    fulfillments: ["ON_SITE"],
    whenRequired: true,
  },
  TECHNICAL_SERVICE: {
    catalog: "Serviços e peças",
    item: "serviço",
    add: "Solicitar",
    details: "Sobre o aparelho",
    when: "Quando você quer trazer/deixar",
    fulfillments: ["PICKUP", "ON_SITE", "DELIVERY"],
    whenRequired: false,
  },
  FASHION: {
    catalog: "Produtos",
    item: "peça",
    add: "Adicionar",
    details: "Entrega ou retirada",
    when: "Data que você precisa",
    fulfillments: ["DELIVERY", "PICKUP"],
    whenRequired: false,
  },
  MARKET: {
    catalog: "Produtos",
    item: "produto",
    add: "Adicionar",
    details: "Entrega ou retirada",
    when: "Data e hora que você precisa",
    fulfillments: ["DELIVERY", "PICKUP"],
    whenRequired: false,
  },
};

export function publicOrderVocabulary(kind: PublicOrderKind): PublicOrderVocabulary {
  return VOCABULARY[kind];
}

/** Tipos de evento/pedido do fluxo guiado da confeitaria. */
export const CONFECTIONERY_EVENT_TYPES = [
  { value: "KIT_SIMPLES", label: "Kit simples / promoção", hint: "Pronto para montar em poucos passos" },
  { value: "BATIZADO", label: "Batizado", hint: "Com nome, cor e detalhes do bebê" },
  { value: "ANIVERSARIO", label: "Aniversário", hint: "Tema, idade e convidados" },
  { value: "CASAMENTO_PERSONALIZADO", label: "Casamento / personalizado", hint: "A gente coleta tudo e um atendente fecha com você" },
] as const;

export type ConfectioneryEventType = (typeof CONFECTIONERY_EVENT_TYPES)[number]["value"];

/** Casamento/personalizado nunca fecha preço sozinho: vai para humano. */
export function needsHumanConversation(
  kind: PublicOrderKind,
  eventType: string | null | undefined,
): boolean {
  return kind === "CONFECTIONERY" && eventType === "CASAMENTO_PERSONALIZADO";
}

function cents(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100);
}

export type PublicCartLine = {
  /** itemId + opções escolhidas (mesma combinação soma quantidade). */
  key: string;
  item: PublicOrderItem;
  quantity: number;
  options: { id: string; label: string; priceDelta: number; group?: string | null }[];
  notes?: string;
};

export function cartLineKey(itemId: string, optionIds: string[], notes = ""): string {
  const key = `${itemId}::${[...optionIds].sort().join("|")}`;
  return notes.trim() ? `${key}::${JSON.stringify(notes.trim())}` : key;
}

export function cartLineUnitPrice(line: Pick<PublicCartLine, "item" | "options">): number {
  return (
    (cents(line.item.price) +
      line.options.reduce((sum, option) => sum + cents(option.priceDelta), 0)) /
    100
  );
}

export type PublicCartTotals = {
  itemsTotal: number;
  addonsTotal: number;
  total: number;
  deposit: number;
  remaining: number;
  count: number;
};

/** Total, sinal (percentual da loja) e restante ao vivo, em centavos. */
export function publicCartTotals(
  lines: PublicCartLine[],
  addons: { addon: PublicOrderAddon; quantity: number }[],
  depositPercent: number | null | undefined,
): PublicCartTotals {
  const itemsCents = lines.reduce(
    (sum, line) => sum + cents(cartLineUnitPrice(line)) * line.quantity,
    0,
  );
  const addonsCents = addons.reduce(
    (sum, entry) => sum + cents(entry.addon.price) * entry.quantity,
    0,
  );
  const totalCents = itemsCents + addonsCents;
  const percent = Math.min(100, Math.max(0, depositPercent ?? 0));
  const depositCents = Math.round((totalCents * percent) / 100);
  return {
    itemsTotal: itemsCents / 100,
    addonsTotal: addonsCents / 100,
    total: totalCents / 100,
    deposit: depositCents / 100,
    remaining: (totalCents - depositCents) / 100,
    count:
      lines.reduce((sum, line) => sum + line.quantity, 0) +
      addons.reduce((sum, entry) => sum + entry.quantity, 0),
  };
}

/** Agrupa o catálogo por categoria, preservando a ordem da loja. */
export function groupItemsByCategory(
  items: PublicOrderItem[],
): { category: string; items: PublicOrderItem[] }[] {
  const groups = new Map<string, PublicOrderItem[]>();
  for (const item of items) {
    const category = item.category?.trim() || "Destaques";
    groups.set(category, [...(groups.get(category) ?? []), item]);
  }
  return [...groups.entries()].map(([category, groupItems]) => ({
    category,
    items: groupItems,
  }));
}

/**
 * Grupo de opções de escolha única (sabor, tamanho...) x múltipla
 * (adicionais, extras, topo...). Heurística pelo nome do grupo que a
 * loja cadastrou; sem grupo, escolha múltipla.
 */
export function isSingleChoiceGroup(group: string | null | undefined): boolean {
  if (!group?.trim()) return false;
  return !/adicion|extra|complement|topo|acompanh/i.test(group);
}

/**
 * Normaliza a config do dono vinda da API. O backend guarda opções como
 * mapas itemOptions/categoryOptions (objetos por item/categoria); a tela
 * edita uma lista única. Sem isto, `.map` em objeto derrubava /encomendas.
 */
export function normalizePublicOrderConfigOptions(config: unknown): {
  addons: PublicOrderAddon[];
  itemOptions: import("@/types/public-order").PublicOrderConfigItemOption[];
} {
  const raw = (config && typeof config === "object" ? config : {}) as Record<string, unknown>;
  const addons = Array.isArray(raw.addons)
    ? raw.addons.filter((a): a is PublicOrderAddon => Boolean(a && typeof a === "object")).map((a) => ({ ...a }))
    : [];
  const options: import("@/types/public-order").PublicOrderConfigItemOption[] = [];
  const pushAll = (value: unknown, extra: Record<string, unknown>) => {
    if (!Array.isArray(value)) return;
    for (const option of value) {
      if (option && typeof option === "object") options.push({ ...(option as object), ...extra } as never);
    }
  };
  if (Array.isArray(raw.itemOptions)) pushAll(raw.itemOptions, {});
  else if (raw.itemOptions && typeof raw.itemOptions === "object") {
    for (const [itemId, value] of Object.entries(raw.itemOptions as Record<string, unknown>)) pushAll(value, { itemId });
  }
  if (raw.categoryOptions && typeof raw.categoryOptions === "object" && !Array.isArray(raw.categoryOptions)) {
    for (const [category, value] of Object.entries(raw.categoryOptions as Record<string, unknown>)) pushAll(value, { category });
  }
  return { addons, itemOptions: options };
}

/** Slug do link público: minúsculas, números e hífen. */
export function slugifyPublicOrder(value: string | null | undefined): string {
  return (typeof value === "string" ? value : "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function isValidPublicSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length >= 3;
}

export function publicOrderUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/$/, "")}/pedido/${encodeURIComponent(slug)}`;
}

/**
 * Saudação curta para a mensagem automática do WhatsApp Business: o link
 * carrega as perguntas que a loja fazia na mão, sem textão na conversa.
 */
export function whatsappGreetingText(storeName: string | null | undefined, link: string): string {
  const name = (typeof storeName === "string" ? storeName : "").trim() || "nossa loja";
  return `Olá! Aqui é da ${name}. Para montar seu pedido rapidinho (com data, detalhes e valores), é só abrir nosso link: ${link} — leva menos de 2 minutos e a gente confirma por aqui. Se preferir, pode me contar por mensagem mesmo.`;
}

export type PublicOrderSummaryData = {
  storeName: string;
  customerName?: string;
  eventLabel?: string | null;
  whenLabel?: string | null;
  guestsCount?: number | null;
  linesLabel: string[];
  addonsLabel?: string[];
  answers?: PublicOrderAnswers;
  fulfillmentLabel?: string | null;
  address?: string | null;
  totalLabel?: string | null;
  depositLabel?: string | null;
  remainingLabel?: string | null;
  code?: string | null;
  needsHuman?: boolean;
  customQuestionLabels?: string[];
};

/**
 * Resumo já preenchido para abrir o WhatsApp da loja (contato manual do
 * cliente, sem automação). No casamento/personalizado é o resumo que o
 * atendente recebe para fechar sem reperguntar tudo.
 */
export function publicOrderWhatsappMessage(data: PublicOrderSummaryData): string {
  const rows: string[] = [
    `Olá, ${data.storeName}! ${data.customerName?.trim() ? `Sou ${data.customerName.trim()} e ` : ""}montei ${data.needsHuman ? "minha solicitação" : "meu pedido"} pelo link de vocês.`,
  ];
  if (data.code) rows.push(`Código: ${data.code}`);
  if (data.eventLabel) rows.push(`Tipo: ${data.eventLabel}`);
  if (data.whenLabel) rows.push(`Data/hora: ${data.whenLabel}`);
  if (data.guestsCount) rows.push(`Convidados: ${data.guestsCount}`);
  if (data.linesLabel.length) rows.push(`Itens: ${data.linesLabel.join("; ")}`);
  if (data.addonsLabel?.length) rows.push(`Adicionais: ${data.addonsLabel.join("; ")}`);
  const a = data.answers ?? {};
  const answerRows: [string, unknown][] = [
    ["Andares", a.cakeFloors],
    ["Tamanho", a.cakeSize],
    ["Sabores", a.flavors],
    ["Recheios", a.fillings],
    ["Cores/tema", a.colorsTheme],
    ["Nome no bolo", a.nameOnCake],
    ["Menino/menina", a.childGender],
    ["Doces", a.wantsSweets == null ? null : a.wantsSweets ? "bolo + doces" : "só o bolo"],
    ["Modelo de inspiração",a.inspiration],
    ["Foto de inspiração", a.inspirationPhotoUrl],
    ["Profissional", a.professionalPreference],
    ["Aparelho/problema", a.deviceProblem],
  ];
  for (const [label, value] of answerRows) {
    if (typeof value === "string" && value.trim()) rows.push(`${label}: ${value.trim()}`);
  }
  if(data.customQuestionLabels?.length) rows.push(...data.customQuestionLabels);
  if (data.fulfillmentLabel) {
    rows.push(
      `Entrega/retirada: ${data.fulfillmentLabel}${data.address?.trim() ? ` — ${data.address.trim()}` : ""}`,
    );
  }
  if (!data.needsHuman && data.totalLabel) {
    rows.push(
      `Total estimado: ${data.totalLabel}${data.depositLabel ? ` · sinal ${data.depositLabel}` : ""}${data.remainingLabel ? ` · restante ${data.remainingLabel}` : ""}`,
    );
  }
  rows.push(
    data.needsHuman
      ? "Podem me ajudar a fechar os detalhes e o valor final?"
      : "Podem confirmar disponibilidade e o sinal para reservar?",
  );
  return rows.join("\n");
}

export function publicOrderWhatsappUrl(
  phone: string | null | undefined,
  data: PublicOrderSummaryData,
): string | null {
  return whatsappUrl(phone, publicOrderWhatsappMessage(data));
}

/* ------------------------------------------------------------------ */
/* Normalização tolerante das respostas (contrato novo + /loja antigo) */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Rede de segurança da vitrine pública: descrição cadastrada pode conter
 * anotação interna da loja (custo, margem, fornecedor...). Remove os trechos
 * com marcador interno e devolve só o texto de cliente — ou null quando não
 * sobra nada apresentável. Não substitui limpar a descrição cadastrada nem
 * um campo de descrição pública no backend.
 */
const INTERNAL_MARKERS =
  /custo(?!-benef)|margem|lucro|pre[çc]o de (?:compra|custo)|valor de compra|fornecedor|estoque interno|uso interno|obs\.? interna|observa[çc][ãa]o interna|comiss[ãa]o interna|markup|\bcmv\b|internal use|supplier|\bcost\b|\bmargin\b|\bprofit\b|coste|margen|proveedor/i;

export function publicDescription(value: string | null | undefined): string | null {
  if (!value) return null;
  const withoutParentheticals = value.replace(/\([^)]*\)|\[[^\]]*\]/g, (segment) =>
    INTERNAL_MARKERS.test(segment) ? " " : segment,
  );
  const kept: string[] = [];
  for (const rawSegment of withoutParentheticals.split(/(?<=[.!?])\s+|\n+|;|\s+-\s+/)) {
    const segment = rawSegment.trim().replace(/\s+/g, " ");
    if (!segment) continue;
    const marker = INTERNAL_MARKERS.exec(segment);
    if (!marker) {
      kept.push(segment);
      continue;
    }
    const prefix = segment.slice(0, marker.index).replace(/[\s,;:·•-]+$/, "").trim();
    if (prefix.length >= 3) kept.push(prefix);
  }
  const result = kept.join(" ").replace(/\s+([.!?,;:])/g, "$1").trim();
  return result || null;
}

function normalizeItem(raw: unknown): PublicOrderItem | null {
  const item = asRecord(raw);
  const id = asString(item.id);
  const name = asString(item.name);
  if (!id || !name) return null;
  const options = Array.isArray(item.options)
    ? item.options.flatMap((option) => {
        const record = asRecord(option);
        const label = asString(record.label);
        if (!label) return [];
        return [
          {
            id: asString(record.id) ?? label,
            label,
            priceDelta: asNumber(record.priceDelta),
            group: asString(record.group),
          },
        ];
      })
    : [];
  return {
    id,
    name,
    description: publicDescription(asString(item.description)),
    price: asNumber(item.price),
    priceOnRequest: item.priceOnRequest === true,
    imageUrl: asString(item.imageUrl),
    category: asString(item.category),
    kind: asString(item.kind),
    options,
  };
}

function normalizeAddon(raw: unknown): PublicOrderAddon | null {
  const addon = asRecord(raw);
  const label = asString(addon.label) ?? asString(addon.name);
  if (!label) return null;
  return { id: asString(addon.id) ?? label, label, price: asNumber(addon.price) };
}

/**
 * Aceita o contrato novo ({store, config, items, addons}) e o formato
 * antigo da vitrine /loja ({company, products}) enquanto o backend novo
 * não está em produção — a página nunca quebra por formato.
 */
export function normalizePublicStore(raw: unknown): PublicStorePageData | null {
  const data = asRecord(raw);
  const storeRaw = asRecord(data.store ?? data.company);
  const name = asString(storeRaw.name) ?? asString(storeRaw.tradeName);
  const slug = asString(storeRaw.slug);
  if (!name || !slug) return null;
  const configRaw = asRecord(data.config);
  const config: PublicOrderConfig = {
    enabled: configRaw.enabled !== false,
    publicLocationAddress: asString(configRaw.publicLocationAddress),
    questions: normalizePublicQuestions(configRaw.questions),
    cakeDetailItemIds: Array.isArray(configRaw.cakeDetailItemIds)?configRaw.cakeDetailItemIds.filter((id):id is string=>typeof id==="string"):null,
    scheduleMode: configRaw.scheduleMode === "OPTIONAL" || configRaw.scheduleMode === "REQUIRED" || configRaw.scheduleMode === "HIDDEN"?configRaw.scheduleMode:"AUTO",
    fulfillmentOptions: Array.isArray(configRaw.fulfillmentOptions)?configRaw.fulfillmentOptions.filter((mode):mode is "DELIVERY"|"PICKUP"|"ON_SITE"=>["DELIVERY","PICKUP","ON_SITE"].includes(String(mode))):null,
    welcomeMessage:
      publicDescription(asString(configRaw.welcomeMessage)) ??
      publicDescription(asString(storeRaw.description)),
    depositPercent:
      configRaw.depositPercent == null ? null : asNumber(configRaw.depositPercent),
    personalizedRedirectText: asString(configRaw.personalizedRedirectText),
    capacityPerDay:
      configRaw.capacityPerDay == null ? null : asNumber(configRaw.capacityPerDay),
  };
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.products)
      ? data.products
      : [];
  const rawAddons = Array.isArray(data.addons)
    ? data.addons
    : Array.isArray(configRaw.addons)
      ? configRaw.addons
      : [];
  return {
    store: {
      name,
      slug,
      segment: asString(storeRaw.segment),
      logoUrl: asString(storeRaw.logoUrl),
      address: data.store ? asString(storeRaw.address) : null,
      whatsapp: asString(storeRaw.whatsapp) ?? asString(configRaw.whatsappNumber),
    },
    config,
    items: rawItems.flatMap((item) => {
      const normalized = normalizeItem(item);
      return normalized ? [normalized] : [];
    }),
    addons: rawAddons.flatMap((addon) => {
      const normalized = normalizeAddon(addon);
      return normalized ? [normalized] : [];
    }),
  };
}

export function normalizePublicTracking(raw: unknown): PublicOrderTracking | null {
  const data = asRecord(raw);
  const order = asRecord(data.order ?? data);
  const code = asString(order.code) ?? asString(data.code);
  if (!code) return null;
  const store = asRecord(order.store ?? data.store);
  const rawItems = Array.isArray(order.items) ? order.items : [];
  const total = asNumber(order.total);
  const deposit = asNumber(order.depositAmount ?? order.depositPaid);
  return {
    code,
    status: asString(order.status) ?? "QUOTE",
    needsHumanConversation: order.needsHumanConversation === true,
    priceOnRequest: order.priceOnRequest === true,
    storeName: asString(order.storeName) ?? asString(store.name) ?? asString(store.tradeName),
    storeSlug: asString(order.storeSlug) ?? asString(store.slug),
    storeAddress: asString(order.storeAddress) ?? asString(store.address),
    whatsapp: asString(order.whatsapp) ?? asString(store.whatsapp),
    whatsappUrl: asString(order.whatsappUrl),
    items: rawItems.flatMap((item) => {
      const record = asRecord(item);
      const name = asString(record.name) ?? asString(record.description);
      if (!name) return [];
      return [
        {
          name,
          quantity: Math.max(1, asNumber(record.quantity) || 1),
          unitPrice: record.unitPrice == null ? null : asNumber(record.unitPrice),
          notes: [asString(record.variation), asString(record.notes)].filter(Boolean).join(" · ") || null,
        },
      ];
    }),
    total,
    depositAmount: deposit,
    remaining:
      order.remaining == null
        ? Math.max(0, cents(total) - cents(deposit)) / 100
        : asNumber(order.remaining),
    scheduledFor: asString(order.scheduledFor) ?? asString(order.scheduledAt),
    fulfillment: asString(order.fulfillment),
    customerName: asString(order.customerName),
  };
}

/** Origem do pedido na agenda do dono (selo "Link público"). */
export function isPublicOrderSource(order: {
  source?: string | null;
  origin?: string | null;
}): boolean {
  const raw = `${order.source ?? ""} ${order.origin ?? ""}`.toUpperCase();
  return /PUBLIC|LINK/.test(raw);
}
