"use client";

import { useT } from "@/i18n/provider";

import { notifyContextChanged } from "@/lib/auth/unit-scope";
import Link from "next/link";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CreditCard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  UserRound,
  WandSparkles,
} from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { setUserProperties, track } from "@/lib/analytics";
import { roleLabels, type AuthSession } from "@/lib/auth/types";
import { can } from "@/lib/permissions";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import NotificationCenter from "./NotificationCenter";

type DashboardHeaderProps = {
  onOpenSidebar: () => void;
  session: AuthSession;
  simpleMode: boolean;
  onSimpleModeChange: (enabled: boolean) => void;
};

export default function DashboardHeader({ onOpenSidebar, session, simpleMode, onSimpleModeChange }: DashboardHeaderProps) {
  const t = useT();

  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const roleLabel = roleLabels[session.membership.role];
  const { data: company } = useCompanySettings();
  const segment = normalizeSegment(company?.presetSegment ?? company?.segment ?? session.company.presetSegment ?? session.company.segment);
  const modules = resolveModules(segment, company?.modules ?? session.company.modules);
  const newOrderHref = segment === "RESTAURANT" ? (modules.has("pos") ? "/pdv" : modules.has("orders") ? "/pedidos?acao=novo" : null) : null;
  const initials = session.user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name[0]?.toUpperCase())
    .join("");

  useEffect(() => {
    if (!profileOpen) return;

    function closeProfileMenu(event: PointerEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    }

    function closeProfileMenuWithKeyboard(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeProfileMenu);
    document.addEventListener("keydown", closeProfileMenuWithKeyboard);

    return () => {
      document.removeEventListener("pointerdown", closeProfileMenu);
      document.removeEventListener("keydown", closeProfileMenuWithKeyboard);
    };
  }, [profileOpen]);

  function toggleProfile() {
    window.dispatchEvent(new Event("mangora-close-notifications"));
    setProfileOpen((current) => !current);
  }

  async function handleLogout() {
    setLogoutLoading(true);
    try {
      await apiRequest<void>("/auth/logout", { method: "POST" });
      track("logout");
      setUserProperties({ logged_in: "false" });
    } catch {
      // A sessão local ainda deve ser encerrada quando a API já a invalidou.
    } finally {
      notifyContextChanged();
      window.location.replace("/login");

      setLogoutLoading(false);
    }
  }

  return (
    <header className="mangora-header sticky top-0 z-30 flex h-[4.25rem] items-center border-b border-slate-200 bg-white/90 px-3 backdrop-blur-xl sm:h-16 sm:px-6 lg:px-8">
      <div className="flex w-full items-center justify-between gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button type="button" onClick={onOpenSidebar} aria-label="Abrir menu" className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 lg:hidden">
            <Menu className="size-4.5" />
          </button>
          <div className="min-w-0 sm:hidden">
            <h1 className="truncate text-[15px] font-extrabold leading-tight text-[#173d2b]">Mangora</h1>
            <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400">Gestão do seu negócio</p>
          </div>
          <div className="hidden min-w-0 sm:block">
            <h1 className="truncate text-sm font-bold text-slate-950">Painel de controle</h1>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">Acompanhe os resultados da sua empresa</p>
          </div>
        </div>

        <div className="hidden max-w-sm flex-1 md:block">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input type="search" placeholder="Buscar no sistema..." className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-orange-300 focus:bg-white focus:ring-4 focus:ring-orange-100" />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {newOrderHref && <Link href={newOrderHref} aria-label={t("navigation.operationTabs.newOrder")} title={t("navigation.operationTabs.newOrder")} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-3 text-xs font-bold text-white hover:bg-orange-700 focus-visible:outline-2 focus-visible:outline-orange-500 lg:hidden"><Plus className="size-5 shrink-0" aria-hidden="true" /><span className="hidden sm:inline">{t("navigation.operationTabs.newOrder")}</span></Link>}
          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 transition hover:border-orange-200 hover:bg-orange-50" title={t("dashboard.essentialOnly")}>
            <WandSparkles className={`size-4 ${simpleMode ? "text-orange-600" : "text-slate-400"}`} />
            <span className="hidden text-[10px] font-black text-slate-700 xl:inline">Modo simples</span>
            <input type="checkbox" aria-label="Ativar modo simples" checked={simpleMode} onChange={(event) => onSimpleModeChange(event.target.checked)} className="peer sr-only" />
            <span aria-hidden="true" className="relative h-5 w-9 rounded-full bg-slate-200 transition peer-checked:bg-orange-500 after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
          </label>
          <NotificationCenter onOpen={() => setProfileOpen(false)} />

          <div ref={profileMenuRef} className="relative">
            <button type="button" onClick={toggleProfile} aria-label={`${session.user.name} ${roleLabel}`} aria-expanded={profileOpen} className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 transition hover:bg-slate-50 sm:pr-3">
              <div className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-br from-orange-600 to-yellow-500 text-[10px] font-black text-white">{initials}</div>
              <div className="hidden text-left sm:block"><p className="max-w-28 truncate text-[11px] font-bold text-slate-800">{session.user.name}</p><p className="text-[9px] text-slate-400">{roleLabel}</p></div>
              <ChevronDown className="hidden size-3.5 text-slate-400 sm:block" />
            </button>

            {profileOpen && (
              <div role="menu" aria-label="Menu do perfil" className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-300/50">
                <div className="border-b border-slate-100 px-3 py-2"><p className="text-xs font-black text-slate-900">{session.user.name}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{session.user.email}</p></div>
                {can(session.membership.role, "company:configure") && <Link href="/configuracoes?secao=company" role="menuitem" className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-orange-700"><UserRound className="size-4" /> Dados da empresa</Link>}
                {can(session.membership.role, "company:configure") && <Link href="/configuracoes?secao=preferences" role="menuitem" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-orange-700"><Settings className="size-4" /> {t("settings.panel.tabs.preferences")}</Link>}
                {can(session.membership.role, "subscription:manage") && <Link href="/assinatura" role="menuitem" className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-orange-700"><CreditCard className="size-4" /> Assinatura</Link>}
  <button type="button" role="menuitem" disabled={logoutLoading} onClick={() => void handleLogout()} className="mt-1 flex w-full items-center gap-2 border-t border-slate-100 px-3 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"><LogOut className="size-4" /> {logoutLoading ? "Saindo..." : "Sair"}</button>
              </div >
            )
}
          </div >
        </div >
      </div >
    </header >
  );
}
