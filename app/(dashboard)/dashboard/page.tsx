import {
    CreditCard,
} from "lucide-react";
import { redirect } from "next/navigation";

import MetricCard from "@/components/dashboard/MetricCard";
import LowStock from "@/components/dashboard/LowStock";
import SegmentHome from "@/components/dashboard/SegmentHome";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import OnboardingChecklist from "@/components/dashboard/OnboardingChecklist";
import { getCurrentSession } from "@/lib/auth/server";
import { getTranslator, getFormatters } from "@/i18n/server";
import { serverApiRequest } from "@/lib/api/server-client";

import type { DashboardData } from "@/types/analytics";

export default async function DashboardPage() {
    const session = await getCurrentSession();
    if (!session) redirect("/login");
    const dashboard = await serverApiRequest<DashboardData>("/analytics/dashboard");
    const { locale, t } = await getTranslator();
    const { formatCurrency, formatDateLong } = await getFormatters();
    const segment = normalizeSegment(session.company.presetSegment ?? session.company.segment);
    const modules = resolveModules(segment, session.company.modules);
    const currentDate = formatDateLong(new Date(), locale);

    return (
            <section className="mangora-dashboard">
                <div className="mangora-dashboard-intro flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                    <div>
                        <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
                            {t("navigation.workspaces.management")}
                        </h1>

                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 shadow-sm">
                        {currentDate.charAt(0).toUpperCase() + currentDate.slice(1)}
                    </div>
                </div>

                <SegmentHome segment={segment} modules={session.company.modules} role={session.membership.role} />

                <OnboardingChecklist
                    companyId={session.company.id}
                    eligible={session.company.subscriptionStatus === "TRIAL"}
                    hasSale={dashboard.recentSales.length > 0}
                    hasCustomer={dashboard.metrics.activeCustomers > 0}
                />

                <div className="mt-5 grid items-start gap-4 xl:grid-cols-2">
                    {modules.has("inventory") && <LowStock products={dashboard.lowStock} />}
                    {dashboard.metrics.receivable !== null && <MetricCard
                        title={t("dashboard.metrics.receivable")}
                        value={formatCurrency(dashboard.metrics.receivable, locale)}
                        description={t("dashboard.metrics.receivableHint", { count: dashboard.metrics.receivableCount })}
                        variation={t("dashboard.metrics.receivableVariation", { count: dashboard.metrics.receivableCount })}
                        trend="neutral"
                        icon={CreditCard}
                        iconClassName="bg-amber-50 text-amber-600"
                    />}
                </div>
            </section>
    );
}
