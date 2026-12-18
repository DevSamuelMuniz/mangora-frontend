"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, type LucideIcon } from "lucide-react";

/**
 * Primitivas de layout das páginas de gestão (Dados, Relatórios, Financeiro,
 * Clientes, Estoque/Insumos, Inventário, Fornecedores e Compras).
 *
 * Regra de composição: uma ação primária em destaque, no máximo uma
 * secundária visível e todo o resto dentro de "Mais ações". Métricas viram
 * uma faixa compacta única (não cards soltos ocupando a tela) e os filtros
 * moram na mesma superfície da tabela, para a página deixar de parecer um
 * PDF gigante e virar uma ferramenta densa e escaneável.
 */

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-orange-600">{eyebrow}</p>
        )}
        <h1 className="mt-0.5 truncate text-2xl font-black tracking-tight text-slate-950">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export const primaryActionClassName =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-4 text-sm font-bold text-white shadow-lg shadow-orange-200 transition hover:-translate-y-0.5 hover:shadow-xl";

export const secondaryActionClassName =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700";

/** Item dentro do menu "Mais ações" (link ou botão). */
export const moreActionItemClassName =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-slate-700 transition hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-slate-400";

/**
 * Menu de ações secundárias. Usa <details> nativo: abre/fecha sem estado,
 * funciona com teclado e não some atrás de overflow da tabela porque fica
 * no cabeçalho da página.
 */
export function MoreActions({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group relative">
      <summary
        aria-label={label}
        className={`${secondaryActionClassName} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        {label}
        <ChevronDown className="size-4 transition group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
        {children}
      </div>
    </details>
  );
}

export type StatItem = {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  iconClassName?: string;
  /** Quando presente, a métrica vira atalho clicável (ex.: filtrar a lista). */
  onClick?: () => void;
  active?: boolean;
};

/** Faixa única de métricas: um card só, dividido, em vez de N cards soltos. */
export function StatStrip({ items }: { items: StatItem[] }) {
  return (
    <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {items.map((item) => {
        const Icon = item.icon;
        const content = (
          <>
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${item.iconClassName ?? "bg-orange-50 text-orange-600"}`}
            >
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[10px] font-semibold text-slate-400">{item.label}</span>
              <span className="block truncate text-base font-black leading-5 text-slate-950">{item.value}</span>
              {item.hint && <span className="block truncate text-[9px] text-slate-400">{item.hint}</span>}
            </span>
          </>
        );
        const className = `flex items-center gap-2.5 border-slate-100 px-3.5 py-3 text-left odd:border-r lg:border-r lg:last:border-r-0 ${
          item.active ? "bg-orange-50" : ""
        }`;
        return item.onClick ? (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            aria-pressed={Boolean(item.active)}
            className={`${className} transition hover:bg-orange-50/70`}
          >
            {content}
          </button>
        ) : (
          <div key={item.label} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

/** Linha de filtros que mora no topo da superfície da tabela. */
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50/60 px-3 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-4">
      {children}
    </div>
  );
}

export const filterInputClassName =
  "h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-orange-300 focus:ring-4 focus:ring-orange-100 sm:w-72";

export const filterSelectClassName =
  "h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 outline-none transition focus:border-orange-300 focus:ring-4 focus:ring-orange-100";

/** Chips de situação: substituem select escondido por filtro visível de 1 toque. */
export function FilterChips<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold transition ${
            value === option.value
              ? "bg-[#123d2b] text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:border-orange-200 hover:text-orange-700"
          }`}
        >
          {option.label}
          {option.count !== undefined && (
            <span
              className={`rounded-full px-1.5 text-[9px] font-black ${
                value === option.value ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
              }`}
            >
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function MoreActionLink({
  href,
  icon: Icon,
  children,
  hint,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <Link href={href} className={moreActionItemClassName}>
      <Icon />
      <span className="min-w-0">
        <span className="block truncate">{children}</span>
        {hint && <span className="block truncate text-[10px] font-medium text-slate-400">{hint}</span>}
      </span>
    </Link>
  );
}
