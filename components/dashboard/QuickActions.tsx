"use client";

import Link from "next/link";
import { useT } from "@/i18n/provider";
import {
  ArrowUpRight,
  CircleDollarSign,
  ClipboardList,
  PackagePlus,
  Scissors,
  ShoppingCart,
  UserPlus,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { normalizeSegment, type SegmentKey } from "@/lib/segments";

type QuickAction = {
  titleKey: string;
  descriptionKey: string;
  href: string;
  icon: LucideIcon;
  className: string;
  /** Rótulo direto no vocabulário do segmento (dispensa chave de i18n). */
  title?: string;
  description?: string;
};

const actions: QuickAction[] = [
  {
    titleKey: "newSale",
    descriptionKey: "newSaleHint",
    href: "/vendas?acao=novo",
    icon: ShoppingCart,
    className: "bg-orange-50 text-orange-600",
  },
  {
    titleKey: "newProduct",
    descriptionKey: "newProductHint",
    href: "/produtos?acao=novo",
    icon: PackagePlus,
    className: "bg-yellow-50 text-yellow-600",
  },
  {
    titleKey: "newCustomer",
    descriptionKey: "newCustomerHint",
    href: "/clientes?acao=novo",
    icon: UserPlus,
    className: "bg-green-50 text-green-600",
  },
  {
    titleKey: "entry",
    descriptionKey: "movementHint",
    href: "/financeiro?acao=novo",
    icon: CircleDollarSign,
    className: "bg-amber-50 text-amber-600",
  },
];

const segmentActions: Partial<Record<SegmentKey, QuickAction[]>> = {
  RESTAURANT: [
    { titleKey: "orders", descriptionKey: "orders", title: "Pedidos", description: "Acompanhar pedidos", href: "/pedidos", icon: ClipboardList, className: "bg-orange-50 text-orange-600" },
    { titleKey: "pos", descriptionKey: "pos", title: "Novo pedido no PDV", description: "Lançar no balcão", href: "/pdv", icon: ShoppingCart, className: "bg-green-50 text-green-600" },
    { titleKey: "menu", descriptionKey: "menu", title: "Cardápio", description: "Itens e preços", href: "/produtos", icon: PackagePlus, className: "bg-yellow-50 text-yellow-600" },
    { titleKey: "customers", descriptionKey: "customers", title: "Clientes", description: "Buscar por telefone", href: "/clientes", icon: UserPlus, className: "bg-amber-50 text-amber-600" },
  ],
  BEAUTY: [
    { titleKey: "services", descriptionKey: "services", title: "Serviços", description: "Preços e duração", href: "/servicos", icon: Scissors, className: "bg-orange-50 text-orange-600" },
    { titleKey: "customers", descriptionKey: "customers", title: "Clientes", description: "Histórico e retorno", href: "/clientes", icon: UserPlus, className: "bg-green-50 text-green-600" },
    { titleKey: "pos", descriptionKey: "pos", title: "Fechar atendimento", description: "Receber no caixa", href: "/pdv", icon: ShoppingCart, className: "bg-yellow-50 text-yellow-600" },
    { titleKey: "products", descriptionKey: "products", title: "Produtos de revenda", description: "Estoque simples", href: "/produtos", icon: PackagePlus, className: "bg-amber-50 text-amber-600" },
  ],
  TECHNICAL_SERVICE: [
    { titleKey: "products", descriptionKey: "products", title: "Peças e acessórios", description: "Estoque e preços", href: "/produtos", icon: PackagePlus, className: "bg-orange-50 text-orange-600" },
    { titleKey: "customers", descriptionKey: "customers", title: "Clientes", description: "Histórico do aparelho", href: "/clientes", icon: UserPlus, className: "bg-green-50 text-green-600" },
    { titleKey: "services", descriptionKey: "services", title: "Serviços de reparo", description: "Catálogo de reparos", href: "/servicos", icon: Wrench, className: "bg-yellow-50 text-yellow-600" },
    { titleKey: "pos", descriptionKey: "pos", title: "Venda rápida", description: "Aparelho e acessório", href: "/pdv", icon: ShoppingCart, className: "bg-amber-50 text-amber-600" },
  ],
  FASHION: [
    { titleKey: "products", descriptionKey: "products", title: "Peças", description: "Cadastro e preços", href: "/produtos", icon: PackagePlus, className: "bg-orange-50 text-orange-600" },
    { titleKey: "pos", descriptionKey: "pos", title: "Venda rápida", description: "Vender na loja", href: "/pdv", icon: ShoppingCart, className: "bg-green-50 text-green-600" },
    { titleKey: "customers", descriptionKey: "customers", title: "Clientes", description: "Histórico de compra", href: "/clientes", icon: UserPlus, className: "bg-yellow-50 text-yellow-600" },
    { titleKey: "labels", descriptionKey: "labels", title: "Etiquetas", description: "Código de barras", href: "/etiquetas", icon: ClipboardList, className: "bg-amber-50 text-amber-600" },
  ],
};

export default function QuickActions({ segment }: { segment?: string }) {
  const t = useT();
  const visibleActions = segmentActions[normalizeSegment(segment)] ?? actions;
  return (
    <article className="mangora-quick-actions rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-sm font-bold text-slate-950">
          {t("dashboard.quickActions.title")}
        </h2>

        <p className="mt-0.5 text-[10px] text-slate-400">
          {t("dashboard.quickActions.subtitle")}
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {visibleActions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.href + action.titleKey}
              href={action.href}
              className="group flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition-colors hover:border-orange-200 hover:bg-orange-50/40 focus-visible:outline-2 focus-visible:outline-orange-500"
            >
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${action.className}`}
              >
                <Icon className="size-4.5" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-800">
                  {action.title ?? t(`dashboard.quickActions.${action.titleKey}`)}
                </p>

                <p className="mt-0.5 truncate text-[9px] text-slate-400">
                  {action.description ?? t(`dashboard.quickActions.${action.descriptionKey}`)}
                </p>
              </div>

              <ArrowUpRight className="size-3.5 text-slate-300 transition group-hover:text-orange-600" />
            </Link>
          );
        })}
      </div>
    </article>
  );
}
