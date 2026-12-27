"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowRightLeft,
  BarChart3,
  Barcode,
  Bot,
  ClipboardCheck,
  Database,
  Layers3,
  Banknote,
  Boxes,
  Building2,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  ShieldCheck,
  FileText,
  FolderTree,
  ClipboardList,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  ShoppingBag,
  Store,
  Truck,
  Wrench,
  Users,
  WalletCards,
  X,
  ChefHat,
  UtensilsCrossed,
  CalendarClock,
  Link2, MessageCircle,
  type LucideIcon,
} from "lucide-react";
import { roleLabels, type AuthSession, type MembershipRole } from "@/lib/auth/types";
import BrandLogo from "@/components/brand/BrandLogo";
import { useToast } from "@/components/ui/toast";
import { useLocale, useT } from "@/i18n/provider";
import { can } from "@/lib/permissions";
import { isSystemAdminEmail } from "@/lib/auth/system-admin";
import { useSwitchCompany, useUnitGroup } from "@/features/units/hooks/useUnits";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { getSegmentPreset, isNavItemVisible, normalizeSegment, resolveModules, scheduledOrdersLabel, segmentLabel, sortByPresetOrder } from "@/lib/segments";
import { restaurantOperationMenu, restaurantOperationArea } from "@/lib/restaurant-operation";
import { SEGMENT_ICONS } from "@/components/segments/segmentIcons";

type SidebarProps = {
  open: boolean;
  onClose: () => void;
  session: AuthSession;
  simpleMode: boolean;
};

type NavigationItem = {
  key: string;
  href: string;
  icon: LucideIcon;
  roles?: MembershipRole[];
  simple?: boolean;
  area?: "orders" | "salesAndCash";
};

type NavigationGroup = { key: string; icon: LucideIcon; items: NavigationItem[] };

const navigationGroups: NavigationGroup[] = [
  { key: "operation", icon: ShoppingBag, items: [
    { key: "pos", href: "/pdv", icon: Barcode, simple: true },
    { key: "sales", href: "/vendas", icon: ShoppingBag, simple: true },
    { key: "cash", href: "/caixa", icon: Banknote, roles: ["OWNER", "ADMIN", "MANAGER", "CASHIER"], simple: true },
    { key: "orders", href: "/pedidos", icon: FileText },
    { key: "kitchen", href: "/cozinha", icon: ChefHat },
    { key: "tables", href: "/mesas", icon: UtensilsCrossed },
    { key: "scheduledOrders", href: "/encomendas", icon: CalendarClock },
  ] },
  { key: "catalog", icon: Package, items: [
    { key: "products", href: "/produtos", icon: Package, simple: true },
    { key: "services", href: "/servicos", icon: Wrench, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "categories", href: "/categorias", icon: FolderTree, roles: ["OWNER", "ADMIN", "MANAGER"] },
  ] },
  { key: "supplies", icon: Boxes, items: [
    { key: "labels", href: "/etiquetas", icon: Barcode, simple: true },
    { key: "stock", href: "/estoque", icon: Boxes, simple: true },
    { key: "transfers", href: "/estoque/transferencias", icon: ArrowRightLeft, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "inventory", href: "/estoque/inventario", icon: ClipboardCheck, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "batches", href: "/estoque/lotes", icon: Layers3, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "purchases", href: "/compras", icon: ClipboardList, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "suppliers", href: "/fornecedores", icon: Truck, roles: ["OWNER", "ADMIN", "MANAGER"] },
  ] },
  { key: "management", icon: CircleDollarSign, items: [
    { key: "customers", href: "/clientes", icon: Users, simple: true },
    { key: "finance", href: "/financeiro", icon: CircleDollarSign, roles: ["OWNER", "ADMIN", "MANAGER"], simple: true },
    { key: "reports", href: "/relatorios", icon: BarChart3, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "data", href: "/dados", icon: Database, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "ai", href: "/gerente-ia", icon: Bot, roles: ["OWNER", "ADMIN", "MANAGER"] },
    { key: "log", href: "/logs", icon: ScrollText, roles: ["OWNER"] },
  ] },
];

const secondaryNavigation: NavigationItem[] = [
  { key: "systemAdmin", href: "/adm/adm/sys", icon: ShieldCheck },
  {
    key: "stores",
    href: "/unidades",
    icon: Store,
    roles: ["OWNER", "ADMIN", "MANAGER"],
  },
  {
    key: "employees",
    href: "/funcionarios",
    icon: Building2,
    roles: ["OWNER", "ADMIN", "MANAGER"],
  },
  {
    key: "subscription",
    href: "/assinatura",
    icon: CreditCard,
    roles: ["OWNER"],
  },
  {
    key: "publicLink",
    href: "/configuracoes?secao=publicLink",
    icon: Link2,
    roles: ["OWNER", "ADMIN"],
  },
  {
    key: "whatsapp",
    href: "/configuracoes?secao=whatsapp",
    icon: MessageCircle,
    roles: ["OWNER", "ADMIN"],
  },
  {
    key: "settings",
    href: "/configuracoes",
    icon: Settings,
    roles: ["OWNER", "ADMIN"],
    simple: true,
  },
];

export default function Sidebar({
  open,
  onClose,
  session,
  simpleMode,
}: SidebarProps) {
  const pathname = usePathname();
  const t = useT();
  const locale = useLocale();

  const { data: group } = useUnitGroup();
  const switchCompany = useSwitchCompany();
  const toast = useToast();
  const [companyOpen, setCompanyOpen] = useState(false);
  const units = group?.units ?? [];
  // Cabeçalho segue a unidade atual do grupo (refetch após trocar de loja),
  // não só a sessão renderizada no servidor, que só muda no reload.
  const currentTradeName =
    units.find((unit) => unit.current)?.company.tradeName ?? session.company.tradeName;
  const [switching, setSwitching] = useState("");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => Object.fromEntries(navigationGroups.map((group) => [group.key, group.items.some((item) => pathname === item.href || pathname.startsWith(item.href + "/"))])));
  // Fundação adaptável: segmento define menu, ordem e vocabulário;
  // módulo oculto some do menu (o dado continua existindo).
  // Sessão não traz presetSegment/modules: menu segue a configuração atual
  // da loja (override do dono esconde/mostra módulo); sessão é fallback.
  const { data: companySettings } = useCompanySettings();
  const segment = normalizeSegment(companySettings?.presetSegment ?? companySettings?.segment ?? session.company.presetSegment ?? session.company.segment);
  const preset = getSegmentPreset(segment);
  const modules = resolveModules(segment, companySettings?.modules ?? session.company.modules);
  const SegmentIcon = SEGMENT_ICONS[segment];
  const itemLabel = (key: string) => key === "salesAndCash" ? t("navigation.operationTabs.salesAndCash") : key === "scheduledOrders" ? scheduledOrdersLabel(segment, locale) : segmentLabel(preset, key, key === "pos" ? "PDV" : t(`navigation.items.${key}`));
  const restaurantIcons = { orders: FileText, kitchen: ChefHat, salesAndCash: Banknote };
  const restaurantOperation: NavigationItem[] = restaurantOperationMenu(modules, session.membership.role, simpleMode)
    .map((item) => ({ ...item, icon: restaurantIcons[item.key] }));
  const visibleNavigationGroups = sortByPresetOrder(
    navigationGroups
      .map((group) => ({
        ...group,
        items: segment === "RESTAURANT" && group.key === "operation" ? restaurantOperation : sortByPresetOrder(
          group.items.filter((item) => isNavItemVisible(item.key, modules) && (!item.roles || item.roles.includes(session.membership.role)) && (!simpleMode || item.simple)),
          preset.itemOrder,
          (item) => item.key,
        ),
      }))
      .filter((group) => group.items.length > 0),
    preset.groupOrder,
    (group) => group.key,
  );
  const visibleSecondaryNavigation = secondaryNavigation.filter((item) => isNavItemVisible(item.key, modules) && (item.key !== "systemAdmin" || isSystemAdminEmail(session.user.email)) && (!item.roles || item.roles.includes(session.membership.role)) && (!simpleMode || item.simple));

  async function switchUnit(membershipId: string, tradeName: string) {
    if (membershipId === session.membership.id) return setCompanyOpen(false);
    try {
      setSwitching(membershipId);
      await switchCompany.mutateAsync({ membershipId, tradeName });
      window.location.replace("/dashboard?toast=Unidade%20alterada");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("units.switchFailed"));
    } finally {
      setSwitching("");
    }
  }

  function isActive(href: string) {
    if (href === "/dashboard") {
      return pathname === href;
    }

    // Casa por segmento: /configuracoes não ativa /configuracoes-fiscais
    return pathname === href || pathname.startsWith(href + "/");
  }

  // Link público e Configurações dividem a rota; a seção distingue o ativo.
  const search = useSyncExternalStore(
    (onChange) => { window.addEventListener("popstate", onChange); return () => window.removeEventListener("popstate", onChange); },
    () => window.location.search,
    () => "",
  );
  function itemIsActive(item: NavigationItem) {
    if (item.key === "publicLink") return pathname === "/configuracoes" && search.includes("secao=publicLink");
    if (item.key === "whatsapp") return pathname === "/configuracoes" && search.includes("secao=whatsapp");
    if (item.key === "settings") return isActive(item.href) && !search.includes("secao=publicLink") && !search.includes("secao=whatsapp");
    return item.area ? restaurantOperationArea(pathname) === item.area : isActive(item.href.split("?")[0]);
  }

  const primaryHref = segment === "RESTAURANT" && !modules.has("pos") ? (modules.has("orders") ? "/pedidos?acao=novo" : null) : preset.primaryAction.href;

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label={t("common.closeMenu")}
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`mangora-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-300 lg:translate-x-0 ${
          open ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link
            href="/dashboard"
            className="flex items-center gap-3"
            onClick={onClose}
          >
            <BrandLogo className="h-9" priority />
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.closeMenu")}
            className="flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="relative px-3 py-4">
          <button
            type="button"
            onClick={() => setCompanyOpen((current) => !current)}
            aria-expanded={companyOpen}
            className="mangora-company-switcher flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition hover:border-orange-200 hover:bg-orange-50"
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: preset.accentSoft, color: preset.accent }}>
              <SegmentIcon className="size-4" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800">
                {currentTradeName}
              </p>
              <p className="truncate text-[10px] text-slate-400">
                {preset.label} · {roleLabels[session.membership.role]}
              </p>
            </div>

            <ChevronDown className="size-4 text-slate-400" />
          </button>

          {companyOpen && (
            <><button type="button" aria-label={t("common.closeStoreSelector")} onClick={() => setCompanyOpen(false)} className="fixed inset-0 z-10 cursor-default" /><div
              role="menu"
              aria-label="Menu da empresa"
              className="absolute inset-x-3 top-[4.5rem] z-20 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
            >
              <div className="px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  Empresa atual
                </p>
                <p className="mt-1 text-xs font-black text-slate-800">
                  {currentTradeName}
                </p>
              </div>
              {units.map((unit) => <button key={unit.membershipId} type="button" role="menuitem" disabled={Boolean(switching)} onClick={() => void switchUnit(unit.membershipId, unit.company.tradeName)} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition ${unit.current ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-50"}`}><span className={`size-2 rounded-full ${unit.current ? "bg-orange-500" : "bg-slate-300"}`} /><span className="min-w-0 flex-1 truncate">{unit.company.unitCode ? `${unit.company.unitCode} · ` : ""}{unit.company.tradeName}</span>{switching === unit.membershipId && <span className="text-[9px]">Trocando...</span>}</button>)}
              <div className="my-1 h-px bg-slate-100" />
              <Link href="/unidades" role="menuitem" onClick={() => { setCompanyOpen(false); onClose(); }} className="flex rounded-lg px-3 py-2 text-[11px] font-bold text-orange-700 hover:bg-orange-50">Gerenciar lojas e consolidado</Link>
              {can(session.membership.role, "company:configure") && <Link
                href="/configuracoes"
                role="menuitem"
                onClick={() => {
                  setCompanyOpen(false);
                  onClose();
                }}
                className="flex rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-orange-50 hover:text-orange-700"
              >
                Editar dados da empresa
              </Link>}
              {can(session.membership.role, "subscription:manage") && <Link
                href="/assinatura"
                role="menuitem"
                onClick={() => {
                  setCompanyOpen(false);
                  onClose();
                }}
                className="flex rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-600 hover:bg-orange-50 hover:text-orange-700"
              >
                Gerenciar assinatura
              </Link>}
            </div></>
          )}
        </div>

        {primaryHref && <div className="px-3 pb-1">
          <Link href={primaryHref} onClick={onClose} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-600 px-3 text-sm font-black text-white shadow-sm transition hover:bg-orange-700">
            <SegmentIcon className="size-4" />
            {segment === "RESTAURANT" ? t("navigation.operationTabs.newOrder") : preset.primaryAction.label}
          </Link>
        </div>}

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {simpleMode ? "Essenciais" : "Principal"}
          </p>

          <div className="space-y-1">
            <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined} onClick={onClose} className={`flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${pathname === "/dashboard" ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}>
              <LayoutDashboard className={`size-4.5 ${pathname === "/dashboard" ? "text-orange-600" : "text-slate-400"}`} />Dashboard
            </Link>
            {simpleMode ? visibleNavigationGroups.flatMap((group) => group.items).map((item) => {
              const ItemIcon = item.icon;
              const active = itemIsActive(item);
              return <Link key={item.href} aria-current={active ? "page" : undefined} href={item.href} onClick={onClose} className={`flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${active ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}>
                <ItemIcon className={`size-4.5 ${active ? "text-orange-600" : "text-slate-400"}`} />
                {itemLabel(item.key)}
              </Link>;
            }) : visibleNavigationGroups.map((group) => {
              const GroupIcon = group.icon;
              const active = group.items.some(itemIsActive);
              const expanded = Boolean(openGroups[group.key]);
              return <div key={group.key} className="rounded-xl">
                <button type="button" data-active={active} onClick={() => setOpenGroups((current) => ({ ...current, [group.key]: !expanded }))} aria-expanded={expanded} className="mangora-nav-group flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold transition">
                  <GroupIcon className={`size-4.5 ${active ? "text-orange-600" : "text-slate-400"}`} />
                  <span className="flex-1 text-left">{t(`navigation.groups.${group.key}`)}</span>
                  <ChevronDown className={`size-3.5 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
                {expanded && <div className="mb-1 ml-5 space-y-0.5 border-l border-white/15 pl-2">
                  {group.items.map((item) => { const ItemIcon = item.icon; const itemActive = itemIsActive(item); return <Link key={item.href} href={item.href} aria-current={itemActive ? "page" : undefined} data-active={itemActive} onClick={onClose} className="mangora-nav-child flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-xs font-semibold transition"><ItemIcon className="size-3.5" />{itemLabel(item.key)}</Link>; })}
                </div>}
              </div>;
            })}
          </div>

          <div className="my-4 h-px bg-slate-200" />

          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {t("navigation.admin")}
          </p>

          <div className="space-y-1">
            {visibleSecondaryNavigation.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${
                    active
                      ? "bg-orange-50 text-orange-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  }`}
                >
                  <Icon
                    className={`size-4.5 ${
                      active
                        ? "text-orange-600"
                        : "text-slate-400"
                    }`}
                  />

                  {itemLabel(item.key)}
                </Link>
              );
            })}
          </div>
        </nav>

        {can(session.membership.role, "subscription:manage") && <div className="border-t border-slate-200 p-3">
          <div className="mangora-sidebar-plan rounded-xl p-3 text-white">
            <div className="flex items-center gap-2">
              <WalletCards className="size-4 text-orange-100" />

              <p className="text-xs font-bold">
                Assinatura da empresa
              </p>
            </div>

            <p className="mt-2 text-[10px] leading-4 text-white/70">
              {t("settings.planHint")}
            </p>

            <Link
              href="/assinatura"
              className="mt-3 flex h-8 items-center justify-center rounded-lg bg-white/15 text-[11px] font-bold transition hover:bg-white/25"
            >
              Gerenciar plano
            </Link>
          </div>
        </div>}
      </aside>
    </>
  );
}
