"use client";

import Link from "next/link";
import { Beef, Fish, Pizza, SlidersHorizontal, UtensilsCrossed } from "lucide-react";

import PizzaCatalogSettings from "@/components/pizza-builder/PizzaCatalogSettings";
import OptionBuilderSettings from "@/components/item-builder/OptionBuilderSettings";
import { BUILDER_KINDS, BUILDER_KIND_META, isOptionBuilderKind } from "@/lib/item-builder";
import type { BuilderKind } from "@/types/item-builder";

const KIND_ICONS: Record<BuilderKind, typeof Pizza> = {
  PIZZA: Pizza,
  BURGER: Beef,
  SUSHI: Fish,
  LUNCH: UtensilsCrossed,
  GENERIC: SlidersHorizontal,
};

/**
 * Montador dentro do Cardápio: um tipo por vez, escolhido nos cartões do
 * topo. Pizza mantém tamanhos/sabores/borda; os demais tipos usam grupos
 * de opções. Nada de bloco solto embaixo da lista de produtos.
 */
export default function BuilderCatalogPanel({ kind }: { kind: BuilderKind }) {
  return (
    <section aria-label="Montador de itens" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 bg-gradient-to-r from-orange-50 via-white to-green-50 px-4 py-4 sm:px-5">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">
          Montador de itens
        </p>
        <h2 className="mt-1 text-lg font-black tracking-tight text-slate-950">
          Como o cliente monta cada item no PDV
        </h2>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
          Escolha o tipo do seu negócio — ou misture: a mesma loja pode ter pizza,
          hambúrguer e marmita. Marque o tipo no cadastro de cada produto e o caixa
          abre o montador certo ao tocar nele.
        </p>
        <nav aria-label="Tipo de montador" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {BUILDER_KINDS.map((item) => {
            const Icon = KIND_ICONS[item];
            const active = item === kind;
            return (
              <Link
                key={item}
                href={`/produtos?aba=montador&tipo=${item}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-2xl border-2 p-3 transition focus-visible:outline-2 focus-visible:outline-orange-600 ${
                  active
                    ? "border-orange-500 bg-white shadow-md shadow-orange-100"
                    : "border-slate-200 bg-white/70 hover:border-orange-300 hover:bg-white"
                }`}
              >
                <span className={`flex size-9 items-center justify-center rounded-xl ${active ? "bg-orange-600 text-white" : "bg-orange-50 text-orange-600"}`}>
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <span className="mt-2 block text-sm font-black text-slate-950">
                  {BUILDER_KIND_META[item].label}
                </span>
                <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">
                  {BUILDER_KIND_META[item].hint}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {kind === "PIZZA" ? (
        <PizzaCatalogSettings embedded />
      ) : isOptionBuilderKind(kind) ? (
        <OptionBuilderSettings kind={kind} />
      ) : null}
    </section>
  );
}
