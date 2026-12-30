"use client";

import Link from "next/link";
import { ArrowUpRight, Banknote, ClipboardList, Copy, Link2 } from "lucide-react";
import type { ReactNode } from "react";

import PublicOrderShareLink from "@/components/public-order/PublicOrderShareLink";
import { useToast } from "@/components/ui/toast";
import { useCurrentCashRegister } from "@/features/cash-registers/hooks/useCashRegister";
import { useOrders } from "@/features/orders/hooks/useOrders";
import { useScheduledOrderList } from "@/features/scheduled-orders/hooks/useScheduledOrders";
import { useCompanySettings } from "@/features/settings/hooks/useSettings";
import { useFormatters, useLocale, useT } from "@/i18n/provider";
import type { AuthSession, MembershipRole } from "@/lib/auth/types";
import { brand } from "@/lib/brand";
import { can } from "@/lib/permissions";
import { resolvePlanFeatures } from "@/lib/plan-features";
import { isValidPublicSlug, publicOrderUrl } from "@/lib/public-order";
import { canAccessCash } from "@/lib/restaurant-operation";
import { normalizeSegment, resolveModules, scheduledOrdersLabel } from "@/lib/segments";
import { SALES_CHANNELS } from "@/lib/workspaces";

type SalesCompany = Pick<AuthSession["company"], "id" | "segment" | "presetSegment" | "modules" | "subscriptionPlan" | "subscriptionStatus" | "features">;

const messages = "navigation.workspaces.operations";
const actionClass = "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1.5 text-xs font-bold text-orange-800 hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-orange-600";

function OperationTile({ title, icon: Icon, children }: { title: string; icon: typeof Banknote; children: ReactNode }) {
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-800">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        {title}
      </h2>
      <div className="mt-3 space-y-2">{children}</div>
    </article>
  );
}

function OperationError({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <div role="status" className="text-xs text-slate-600">
      <p>{t(`${messages}.unavailable`)}</p>
      <button type="button" className={actionClass} onClick={onRetry}>{t("common.actions.refresh")}</button>
    </div>
  );
}

function CashStatus() {
  const t = useT();
  const { formatDateTime } = useFormatters();
  const cash = useCurrentCashRegister();
  const open = cash.data?.status === "OPEN";

  return (
    <OperationTile title={t("navigation.items.cash")} icon={Banknote}>
      {cash.isError ? <OperationError onRetry={() => void cash.refetch()} /> : (
        <div role="status">
          <p className={`text-base font-extrabold ${open ? "text-emerald-800" : "text-slate-900"}`}>
            {t(cash.isPending ? "common.status.loading" : `${messages}.${open ? "cashOpen" : "cashClosed"}`)}
          </p>
          {open && cash.data && <p className="mt-1 text-xs text-slate-600">
            {t(`${messages}.cashOpenedAt`, { time: formatDateTime(new Date(cash.data.openedAt)) })}
          </p>}
        </div>
      )}
      <Link href="/caixa" className={actionClass}>
        {t(`${messages}.${cash.isSuccess && !open ? "openCash" : "viewCash"}`)}
        <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </Link>
    </OperationTile>
  );
}

function OrderQueue() {
  const t = useT();
  const { formatNumber } = useFormatters();
  const orders = useOrders(true);
  const list = orders.data ?? [];
  const counts = [
    { label: "new", value: list.filter(({ status }) => status === "NEW").length },
    { label: "preparing", value: list.filter(({ status }) => status === "PREPARING").length },
    { label: "ready", value: list.filter(({ status }) => status === "READY").length },
  ];

  return (
    <OperationTile title={t(`${messages}.orderQueue`)} icon={ClipboardList}>
      {orders.isError ? <OperationError onRetry={() => void orders.refetch()} /> : orders.isPending ? (
        <p role="status" className="text-xs text-slate-600">{t("common.status.loading")}</p>
      ) : (
        <dl className="grid grid-cols-3 gap-2">
          {counts.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse gap-1 rounded-lg bg-slate-50 p-2">
              <dt className="text-xs text-slate-600">{t(`${messages}.${label}`)}</dt>
              <dd className="text-base font-extrabold tabular-nums text-slate-950">{formatNumber(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <Link href="/pedidos" className={actionClass}>
        {t(`${messages}.viewOrders`)}<ArrowUpRight className="size-3.5" aria-hidden="true" />
      </Link>
    </OperationTile>
  );
}

function ScheduledQueue({ title }: { title: string }) {
  const t = useT();
  const { formatNumber } = useFormatters();
  const scheduled = useScheduledOrderList(true);
  const active = scheduled.data?.filter(({ status }) => status !== "DELIVERED" && status !== "CANCELLED").length ?? 0;

  return (
    <OperationTile title={title} icon={ClipboardList}>
      {scheduled.isError ? <OperationError onRetry={() => void scheduled.refetch()} /> : scheduled.isPending ? (
        <p role="status" className="text-xs text-slate-600">{t("common.status.loading")}</p>
      ) : (
        <p className="text-base font-extrabold text-slate-950">
          {formatNumber(active)} <span className="text-xs font-normal text-slate-600">{t(`${messages}.scheduledActive`)}</span>
        </p>
      )}
      <Link href="/encomendas" className={actionClass}>
        {t(`${messages}.viewScheduled`)}<ArrowUpRight className="size-3.5" aria-hidden="true" />
      </Link>
    </OperationTile>
  );
}

function PublicChannel({ settings, company, role }: { settings: ReturnType<typeof useCompanySettings>; company: SalesCompany; role: MembershipRole }) {
  const t = useT();
  const toast = useToast();
  const current = settings.data?.id === company.id ? settings.data : undefined;
  const features = resolvePlanFeatures(current) ?? resolvePlanFeatures(company);
  const canConfigure = can(role, "company:configure");
  const url = !settings.isError && features?.publicOrderLink === true &&
    current?.status === "ACTIVE" && current.publicOrderConfig?.enabled && isValidPublicSlug(current.slug)
    ? publicOrderUrl(brand.url, current.slug)
    : null;

  if (!url && !canConfigure) return null;

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("publicOrder.owner.copied"));
    } catch {
      toast.error(t("publicOrder.owner.copyError"));
    }
  }

  return (
    <OperationTile title={t("navigation.items.publicLink")} icon={Link2}>
      {url ? (
        <>
          <a href={url} target="_blank" rel="noreferrer" className="block break-all text-xs text-slate-700 underline decoration-slate-300 underline-offset-2 hover:text-orange-800">{url}</a>
          <div className="flex flex-wrap gap-x-2">
            <button type="button" onClick={() => void copyLink(url)} className={actionClass}>
              <Copy className="size-3.5" aria-hidden="true" />{t("publicOrder.owner.copy")}
            </button>
            <PublicOrderShareLink url={url} className={actionClass} />
          </div>
        </>
      ) : settings.isError || (!current && !settings.isPending) ? (
        <OperationError onRetry={() => void settings.refetch()} />
      ) : (
        <p className="text-xs text-slate-600">
          {t(settings.isPending ? "common.status.loading" : features?.publicOrderLink === false ? "publicOrder.owner.planLockedTitle" : "publicOrder.owner.disabled")}
        </p>
      )}
      {canConfigure && <Link href={SALES_CHANNELS} className={actionClass}>
        {t("navigation.workspaces.channels")}<ArrowUpRight className="size-3.5" aria-hidden="true" />
      </Link>}
    </OperationTile>
  );
}

export default function SalesOperations({ company, role }: { company: SalesCompany; role: MembershipRole }) {
  const t = useT();
  const locale = useLocale();
  const settings = useCompanySettings();
  const current = settings.data?.id === company.id ? settings.data : undefined;
  const segment = normalizeSegment(current?.presetSegment ?? current?.segment ?? company.presetSegment ?? company.segment);
  const modules = resolveModules(segment, current?.modules ?? company.modules);

  return (
    <section aria-label={t(`${messages}.title`)} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4 empty:hidden">
      {canAccessCash(role) && <CashStatus />}
      {modules.has("orders") && <OrderQueue />}
      {modules.has("scheduledOrders") && <ScheduledQueue title={scheduledOrdersLabel(segment, locale)} />}
      <PublicChannel settings={settings} company={company} role={role} />
    </section>
  );
}
