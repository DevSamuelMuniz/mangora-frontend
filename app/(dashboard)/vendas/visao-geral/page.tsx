import {
    CircleDollarSign,
    Barcode,
    ClipboardList,
    ShoppingBag,
    TrendingUp,
    Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import MetricCard from "@/components/dashboard/MetricCard";
import SalesChart from "@/components/dashboard/SalesChart";
import RecentSales from "@/components/dashboard/RecentSales";
import { can } from "@/lib/permissions";
import SalesOperations from "@/components/dashboard/SalesOperations";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import { getCurrentSession } from "@/lib/auth/server";
import { getTranslator, getFormatters } from "@/i18n/server";
import { serverApiRequest } from "@/lib/api/server-client";

import type { DashboardData } from "@/types/analytics";

export async function generateMetadata() {
    const { t } = await getTranslator();
    return { title: t("navigation.workspaces.sales") };
}

export default async function SalesOverviewPage() {
    const session = await getCurrentSession();
    if (!session) redirect("/login");
    const dashboard = await serverApiRequest<DashboardData>("/analytics/dashboard");
    const { locale, t } = await getTranslator();
    const { formatCurrency, formatDateLong, formatNumber } = await getFormatters();
    const role = session.membership.role;
    const modules = resolveModules(normalizeSegment(session.company.presetSegment ?? session.company.segment), session.company.modules);
    const canCreateCustomer = can(role, "customers:write");
    const actions = [
        { visible: modules.has("pos") && can(role, "sales:operate"), href: "/pdv", label: t("navigation.operationTabs.pos"), icon: Barcode },
        { visible: modules.has("orders") && can(role, "sales:operate"), href: "/pedidos?acao=novo", label: t("navigation.operationTabs.newOrder"), icon: ClipboardList },
        {
            visible: true,
            href: canCreateCustomer ? "/clientes?acao=novo" : "/clientes",
            label: t(canCreateCustomer ? "workspace.modal.newCustomer" : "navigation.items.customers"),
            icon: Users,
        },
    ].filter((action) => action.visible);
    const currentDate = formatDateLong(new Date(), locale);

    return (
            <section className="mangora-dashboard">
                <div className="mangora-dashboard-intro flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                            {t("navigation.workspaces.sales")}
                        </h1>

                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 shadow-sm">
                        {currentDate.charAt(0).toUpperCase() + currentDate.slice(1)}
                    </div>
                </div>

                <nav aria-label={t("navigation.workspaces.sales")} className="mt-5 flex flex-wrap gap-2 rounded-2xl border border-orange-200 bg-orange-50 p-3">
                    {actions.map(({ href, label, icon: Icon }, index) => (
                        <Link
                            key={href}
                            href={href}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 ${index === 0 ? "bg-orange-700 text-white hover:bg-orange-800" : "border border-orange-200 bg-white text-orange-900 hover:bg-orange-100"}`}
                        >
                            <Icon className="size-4" aria-hidden="true" />
                            {label}
                        </Link>
                    ))}
                </nav>

                <SalesOperations company={session.company} role={role} />

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <MetricCard
                        title={t("dashboard.metrics.revenue")}
                        value={formatCurrency(dashboard.metrics.revenue, locale)}
                        description={t(dashboard.metrics.revenueVariation === null ? "dashboard.metrics.todayOnly" : "dashboard.metrics.revenueHint")}
                        variation={dashboard.metrics.revenueVariation === null ? undefined : `${formatNumber(Math.abs(dashboard.metrics.revenueVariation), locale)}%`}
                        trend={getTrend(dashboard.metrics.revenueVariation)}
                        icon={CircleDollarSign}
                        iconClassName="bg-green-50 text-green-600"
                    />

                    <MetricCard
                        title={t("dashboard.metrics.sales")}
                        value={formatNumber(dashboard.metrics.sales, locale)}
                        description={t(dashboard.metrics.salesVariation === null ? "dashboard.metrics.todayOnly" : "dashboard.metrics.salesHint")}
                        variation={dashboard.metrics.salesVariation === null ? undefined : `${formatNumber(Math.abs(dashboard.metrics.salesVariation), locale)}%`}
                        trend={getTrend(dashboard.metrics.salesVariation)}
                        icon={ShoppingBag}
                        iconClassName="bg-orange-50 text-orange-600"
                    />

                    <MetricCard
                        title={t("dashboard.metrics.ticket")}
                        value={formatCurrency(dashboard.metrics.averageTicket, locale)}
                        description={t("dashboard.metrics.ticketHint")}
                        variation={dashboard.metrics.ticketVariation === null ? undefined : `${formatNumber(Math.abs(dashboard.metrics.ticketVariation), locale)}%`}
                        trend={getTrend(dashboard.metrics.ticketVariation)}
                        icon={TrendingUp}
                        iconClassName="bg-yellow-50 text-yellow-600"
                    />
                </div>

                <div className={`mt-4 grid gap-4 ${dashboard.charts ? "xl:grid-cols-[1.55fr_0.75fr]" : ""}`}>
                    {dashboard.charts && <SalesChart charts={dashboard.charts} />}

                    <div className="grid gap-4">
                        <MetricCard
                            title={t("dashboard.metrics.customers")}
                            value={formatNumber(dashboard.metrics.activeCustomers, locale)}
                            description={t("dashboard.metrics.customersHint", { count: dashboard.metrics.newCustomersThisMonth })}
                            variation={t("dashboard.metrics.customersVariation", { count: dashboard.metrics.newCustomersThisMonth })}
                            trend={dashboard.metrics.newCustomersThisMonth > 0 ? "up" : "neutral"}
                            icon={Users}
                            iconClassName="bg-amber-50 text-amber-600"
                        />
                    </div>
                </div>

                <div className="mt-4">
                    <RecentSales sales={dashboard.recentSales} canOperate={can(role, "sales:operate")} />
                </div>
            </section>
    );
}

function getTrend(value: number | null): "up" | "down" | "neutral" { return value === null ? "neutral" : value > 0 ? "up" : value < 0 ? "down" : "neutral"; }
