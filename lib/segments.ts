/**
 * Fundação adaptável do Mangora: um núcleo só, cinco caras.
 *
 * Cada loja tem um segmento principal. O preset define menu visível e ordem,
 * ação principal, vocabulário, cor de apoio e módulos ligados por padrão.
 * Módulos podem ser ligados/desligados por loja (override do dono); desligar
 * só esconde a tela, nunca apaga dado.
 *
 * Contrato com o backend:
 * - `presetSegment` da loja é a fonte canônica do preset (RESTAURANT | BEAUTY |
 *   TECHNICAL_SERVICE | FASHION | MARKET); `segment` guarda o valor gravado,
 *   que pode ser legado (SALON, SNACK_BAR, TECHNICAL_ASSISTANCE, RETAIL...).
 *   Sem presetSegment, normalizamos o segment aqui; desconhecido cai em MARKET.
 * - `modules` efetivos da loja, quando a API entrega: lista de chaves ligadas,
 *   mapa chave->boolean ou lista de { key|module, enabled }. Quando a API ainda
 *   não entrega, derivamos do preset local sem quebrar.
 */

export type SegmentKey = "RESTAURANT" | "BEAUTY" | "TECHNICAL_SERVICE" | "FASHION" | "MARKET";

export type ModuleKey =
  | "pos"
  | "orders"
  | "services"
  | "inventory"
  | "purchases"
  | "transfers"
  | "lots"
  | "labels"
  | "employees"
  | "reports"
  | "pizzaBuilder"
  | "kitchen"
  | "tables"
  | "scheduledOrders";

export const MODULE_KEYS: ModuleKey[] = [
  "pos",
  "orders",
  "services",
  "inventory",
  "purchases",
  "transfers",
  "lots",
  "labels",
  "employees",
  "reports",
  "pizzaBuilder",
  "kitchen",
  "tables",
  "scheduledOrders",
];

export const MODULE_LABELS: Record<ModuleKey, { label: string; hint: string }> = {
  pos: { label: "PDV / venda rápida", hint: "Terminal de vendas no balcão" },
  orders: { label: "Pedidos", hint: "Pedidos lançados e acompanhados" },
  services: { label: "Serviços", hint: "Catálogo de serviços prestados" },
  inventory: { label: "Estoque", hint: "Saldo, movimentações e inventário" },
  purchases: { label: "Compras e fornecedores", hint: "Compras, contas e fornecedores" },
  transfers: { label: "Transferências entre lojas", hint: "Mover estoque entre unidades" },
  lots: { label: "Lotes e validade", hint: "Controle de lotes e vencimento" },
  labels: { label: "Etiquetas e código de barras", hint: "Impressão de etiquetas" },
  employees: { label: "Funcionários", hint: "Equipe e permissões de acesso" },
  reports: { label: "Relatórios", hint: "Relatórios de vendas e operação" },
  pizzaBuilder: { label: "Montador de itens", hint: "Pizza, hambúrguer, sushi, almoço e genérico no PDV" },
  kitchen: { label: "Cozinha / KDS", hint: "Fila de preparo e comanda de cozinha" },
  tables: { label: "Mesas", hint: "Mesas do salão e conta por mesa" },
  scheduledOrders: { label: "Encomendas / pedidos programados", hint: "Agenda de encomendas com data, sinal, restante e comanda" },
};

const SEGMENT_ALIASES: Record<string, SegmentKey> = {
  RESTAURANT: "RESTAURANT",
  SNACK_BAR: "RESTAURANT",
  BAKERY: "RESTAURANT",
  FOOD: "RESTAURANT",
  DELIVERY: "RESTAURANT",
  BEAUTY: "BEAUTY",
  SALON: "BEAUTY",
  BARBERSHOP: "BEAUTY",
  BARBER: "BEAUTY",
  TECHNICAL_SERVICE: "TECHNICAL_SERVICE",
  TECHNICAL_ASSISTANCE: "TECHNICAL_SERVICE",
  ASSISTANCE: "TECHNICAL_SERVICE",
  FASHION: "FASHION",
  CLOTHING: "FASHION",
  MARKET: "MARKET",
  RETAIL: "MARKET",
  SERVICE_PROVIDER: "TECHNICAL_SERVICE",
  OTHER: "MARKET",
};

export function normalizeSegment(raw: string | null | undefined): SegmentKey {
  if (!raw) return "MARKET";
  return SEGMENT_ALIASES[raw.trim().toUpperCase()] ?? "MARKET";
}

export type SegmentPreset = {
  key: SegmentKey;
  /** Nome na língua do dono. */
  label: string;
  /** Frase de dor / promessa curta para o cartão de onboarding. */
  tagline: string;
  /** Cor de apoio do segmento. Ação primária continua laranja Mangora. */
  accent: string;
  accentSoft: string;
  /** Ação principal da tela inicial. */
  primaryAction: { label: string; href: string };
  /** Título/subtítulo da tela inicial no vocabulário do setor. */
  homeTitle: string;
  homeSubtitle: string;
  /** Módulos ligados por padrão neste preset. */
  modules: ModuleKey[];
  /** Ordem dos grupos do menu principal. */
  groupOrder: string[];
  /** Ordem dos itens dentro do menu (chaves de navegação). */
  itemOrder: string[];
  /** Vocabulário: chave de navegação -> rótulo do setor. */
  labels: Record<string, string>;
  /** Itens que aparecem na prévia do onboarding, na ordem. */
  previewMenu: string[];
};

// Matriz de defaults alinhada front/back (decisão 27/12/2026): funcionalidades
// uniformes nos 5 segmentos. Base genérica ligada em todos: pos, orders,
// services, inventory, purchases, labels, employees, reports e
// scheduledOrders (encomendas/pedidos programados em todo segmento),
// transfers e lots — mesma matriz do backend (company-modules.ts).
// Específicos: montador/cozinha (KDS)/mesas só restaurante por padrão.
// Base de mercado: tudo menos montador/cozinha/mesas.
const ALL_MODULES: ModuleKey[] = MODULE_KEYS.filter((key) => key !== "pizzaBuilder" && key !== "kitchen" && key !== "tables");

export const SEGMENT_PRESETS: Record<SegmentKey, SegmentPreset> = {
  RESTAURANT: {
    key: "RESTAURANT",
    label: "Restaurante e delivery",
    tagline: "Pedido lançado rápido no pico, sem insumo aparecendo no caixa.",
    accent: "#849A55",
    accentSoft: "#EEF3E2",
    primaryAction: { label: "Novo pedido", href: "/pdv" },
    homeTitle: "Sua operação de pedidos",
    homeSubtitle: "Pedidos, cardápio e caixa no mesmo lugar, na língua do seu restaurante.",
    modules: ["pos", "orders", "services", "inventory", "purchases", "transfers", "lots", "labels", "employees", "reports", "pizzaBuilder", "kitchen", "tables", "scheduledOrders"],
    groupOrder: ["operation", "catalog", "supplies", "management"],
    itemOrder: ["orders", "kitchen", "tables", "scheduledOrders", "pos", "sales", "cash", "products", "services", "categories", "stock", "labels", "purchases", "suppliers", "customers", "finance", "reports"],
    labels: {
      pos: "PDV / Novo pedido",
      orders: "Pedidos",
      kitchen: "Cozinha",
      tables: "Mesas",
      scheduledOrders: "Encomendas",
      products: "Cardápio",
      stock: "Estoque e insumos",
      employees: "Equipe",
      sales: "Vendas",
    },
    previewMenu: ["Pedidos", "Cozinha", "PDV / Novo pedido", "Cardápio", "Clientes", "Caixa", "Estoque e insumos", "Financeiro"],
  },
  BEAUTY: {
    key: "BEAUTY",
    label: "Salão e barbearia",
    tagline: "Serviços, profissionais e clientes organizados, sem menu de mercado.",
    accent: "#7D9B76",
    accentSoft: "#EDF3EA",
    primaryAction: { label: "Ver serviços", href: "/servicos" },
    homeTitle: "Seu salão organizado",
    homeSubtitle: "Serviços, clientes e caixa do dia, sem ferramentas que você não usa.",
    modules: ["pos", "orders", "services", "inventory", "purchases", "transfers", "lots", "labels", "employees", "reports", "scheduledOrders"],
    groupOrder: ["catalog", "operation", "management", "supplies"],
    itemOrder: ["services", "scheduledOrders", "orders", "products", "categories", "pos", "sales", "cash", "customers", "finance", "reports", "stock", "labels", "purchases", "suppliers"],
    labels: {
      pos: "Fechar atendimento",
      services: "Serviços",
      products: "Produtos de revenda",
      employees: "Profissionais",
      stock: "Estoque de revenda",
      sales: "Vendas",
      scheduledOrders: "Pedidos programados",
    },
    previewMenu: ["Serviços", "Clientes", "Profissionais", "Fechar atendimento", "Produtos de revenda", "Caixa", "Financeiro"],
  },
  TECHNICAL_SERVICE: {
    key: "TECHNICAL_SERVICE",
    label: "Assistência técnica",
    tagline: "Peças, acessórios e clientes acháveis em segundos no balcão.",
    accent: "#193511",
    accentSoft: "#E7EDE3",
    primaryAction: { label: "Peças e acessórios", href: "/produtos" },
    homeTitle: "Sua bancada sob controle",
    homeSubtitle: "Peças, acessórios, serviços de reparo e clientes no mesmo caixa.",
    modules: ["pos", "orders", "services", "inventory", "purchases", "transfers", "lots", "labels", "employees", "reports", "scheduledOrders"],
    groupOrder: ["catalog", "operation", "supplies", "management"],
    itemOrder: ["products", "services", "scheduledOrders", "orders", "categories", "pos", "sales", "cash", "stock", "purchases", "suppliers", "labels", "customers", "finance", "reports"],
    labels: {
      pos: "Venda rápida",
      products: "Peças e acessórios",
      services: "Serviços de reparo",
      employees: "Técnicos",
      stock: "Estoque de peças",
      sales: "Vendas",
      scheduledOrders: "Entregas programadas",
    },
    previewMenu: ["Peças e acessórios", "Clientes", "Venda rápida", "Serviços de reparo", "Compras", "Caixa", "Financeiro"],
  },
  FASHION: {
    key: "FASHION",
    label: "Loja e moda",
    tagline: "Peças, estoque e venda rápida com etiqueta, sem vocabulário de comida.",
    accent: "#D98E4A",
    accentSoft: "#FBF0E2",
    primaryAction: { label: "Ver peças", href: "/produtos" },
    homeTitle: "Sua loja sob controle",
    homeSubtitle: "Peças, estoque por loja e venda rápida, na língua da sua loja.",
    modules: ["pos", "orders", "services", "inventory", "purchases", "transfers", "lots", "labels", "employees", "reports", "scheduledOrders"],
    groupOrder: ["catalog", "operation", "supplies", "management"],
    itemOrder: ["products", "services", "scheduledOrders", "orders", "categories", "pos", "sales", "cash", "labels", "stock", "transfers", "purchases", "suppliers", "customers", "finance", "reports"],
    labels: {
      pos: "Venda rápida",
      products: "Peças",
      employees: "Equipe",
      stock: "Estoque",
      sales: "Vendas",
      scheduledOrders: "Encomendas",
    },
    previewMenu: ["Peças", "Venda rápida", "Clientes", "Etiquetas", "Estoque", "Caixa", "Financeiro"],
  },
  MARKET: {
    key: "MARKET",
    label: "Mercado e varejo",
    tagline: "Caixa rápido por código de barras, estoque e fiado sob controle.",
    accent: "#F89E09",
    accentSoft: "#FEF3DF",
    primaryAction: { label: "Abrir o PDV", href: "/pdv" },
    homeTitle: "Seu caixa andando",
    homeSubtitle: "PDV, estoque, compras e contas, do jeito que o varejo já usa.",
    // Mercado é a base e a loja de regressão: nada some do menu atual.
    modules: ALL_MODULES,
    groupOrder: ["operation", "catalog", "supplies", "management"],
    itemOrder: ["pos", "sales", "cash", "orders", "scheduledOrders", "products", "services", "categories", "labels", "stock", "transfers", "inventory", "batches", "purchases", "suppliers", "customers", "finance", "reports"],
    labels: {
      pos: "PDV",
      products: "Produtos",
      employees: "Funcionários",
      stock: "Estoque",
      sales: "Vendas",
      scheduledOrders: "Pedidos programados",
    },
    previewMenu: ["PDV", "Vendas", "Caixa", "Produtos", "Estoque", "Clientes", "Financeiro"],
  },
};

export const SEGMENT_KEYS = Object.keys(SEGMENT_PRESETS) as SegmentKey[];

export function getSegmentPreset(raw: string | null | undefined): SegmentPreset {
  return SEGMENT_PRESETS[normalizeSegment(raw)];
}

/** Formatos aceitos de `modules` vindos da API (defensivo entre contratos). */
export type RawModules =
  | string[]
  | Record<string, boolean>
  | Array<{ key?: string; module?: string; enabled?: boolean }>
  | null
  | undefined;

function isModuleKey(value: string): value is ModuleKey {
  return (MODULE_KEYS as string[]).includes(value);
}

/**
 * Módulos efetivos da loja. Se a API entrega `modules`, ele manda:
 * - lista de chaves = exatamente os ligados;
 * - mapa chave->boolean = override sobre o preset;
 * - lista de objetos = os com `enabled !== false`.
 * Sem `modules` na API, vale o preset do segmento.
 */
export function resolveModules(segment: SegmentKey, raw?: RawModules): Set<ModuleKey> {
  const preset = new Set(SEGMENT_PRESETS[segment].modules);
  if (raw == null) return preset;

  if (Array.isArray(raw)) {
    if (!raw.length) return preset;
    const enabled = new Set<ModuleKey>();
    for (const entry of raw) {
      if (typeof entry === "string") {
        if (isModuleKey(entry)) enabled.add(entry);
      } else if (entry && typeof entry === "object") {
        const key = entry.key ?? entry.module;
        if (key && isModuleKey(key) && entry.enabled !== false) enabled.add(key);
      }
    }
    return enabled.size ? enabled : preset;
  }

  if (typeof raw === "object") {
    const entries = Object.entries(raw).filter(([key]) => isModuleKey(key));
    if (!entries.length) return preset;
    const result = new Set(preset);
    for (const [key, value] of entries) {
      if (value) result.add(key as ModuleKey);
      else result.delete(key as ModuleKey);
    }
    return result;
  }

  return preset;
}

/** Item de navegação -> módulo que o controla (null = núcleo, sempre visível). */
export const NAV_ITEM_MODULE: Record<string, ModuleKey | null> = {
  pos: "pos",
  orders: "orders",
  kitchen: "kitchen",
  tables: "tables",
  scheduledOrders: "scheduledOrders",
  services: "services",
  stock: "inventory",
  inventory: "inventory",
  transfers: "transfers",
  batches: "lots",
  labels: "labels",
  purchases: "purchases",
  suppliers: "purchases",
  employees: "employees",
  reports: "reports",
};

export function isNavItemVisible(itemKey: string, modules: Set<ModuleKey>): boolean {
  const moduleKey = NAV_ITEM_MODULE[itemKey];
  return !moduleKey || modules.has(moduleKey);
}

/** Rótulo do item no vocabulário do segmento (fallback: rótulo padrão). */
export function segmentLabel(preset: SegmentPreset, itemKey: string, fallback: string): string {
  return preset.labels[itemKey] ?? fallback;
}

/** Ordena chaves conforme a ordem do preset; desconhecidas vão para o fim, estáveis. */
export function sortByPresetOrder<T>(items: T[], order: string[], keyOf: (item: T) => string): T[] {
  const rank = new Map(order.map((key, index) => [key, index]));
  return [...items].sort((a, b) => (rank.get(keyOf(a)) ?? order.length) - (rank.get(keyOf(b)) ?? order.length));
}

/**
 * Vocabulário do módulo de encomendas por segmento (título da página e menu).
 * Restaurante/confeitaria e loja/moda falam "Encomendas"; mercado e
 * salão/barbearia, "Pedidos programados"; assistência, "Entregas programadas".
 * Fora do português, o termo é traduzido sem perder a distinção.
 */
export function scheduledOrdersLabel(segment: SegmentKey, locale = "pt-BR"): string {
  const technical = segment === "TECHNICAL_SERVICE";
  const scheduled = segment === "MARKET" || segment === "BEAUTY";
  if (locale.startsWith("en")) return technical ? "Scheduled deliveries" : scheduled ? "Scheduled orders" : "Pre-orders";
  if (locale.startsWith("es")) return technical ? "Entregas programadas" : scheduled ? "Pedidos programados" : "Encargos";
  if (technical) return "Entregas programadas";
  if (scheduled) return "Pedidos programados";
  return "Encomendas";
}
