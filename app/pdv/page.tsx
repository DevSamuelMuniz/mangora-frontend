import { Suspense } from "react";
import { redirect } from "next/navigation";

import UnitQueryProvider from "@/components/providers/UnitQueryProvider";
import PdvScreen from "@/components/pdv/PdvScreen";
import { getCurrentSession } from "@/lib/auth/server";
import { can } from "@/lib/permissions";
import { normalizeSegment, resolveModules } from "@/lib/segments";
import { WORKSPACE_HOME } from "@/lib/workspaces";
import { PrintScopeProvider } from "@/lib/printing/scope";

export const metadata = {
    title: "PDV",
    robots: { index: false, follow: false },
};

export default async function PdvPage() {
    const session = await getCurrentSession();
    if (!session) redirect("/login");
    if (session.security.nextStep) redirect("/seguranca-da-conta");
    if (session.company.accessBlocked) redirect("/assinatura/cobrancas");

    const segment = normalizeSegment(session.company.presetSegment ?? session.company.segment);
    const modules = resolveModules(segment, session.company.modules);
    if (!can(session.membership.role, "sales:operate") || !modules.has("pos")) redirect(WORKSPACE_HOME.sales);

    return <UnitQueryProvider key={session.user.id+":"+session.company.id} scope={{userId:session.user.id,companyId:session.company.id}} tradeName={session.company.tradeName}><PrintScopeProvider companyId={session.company.id}><Suspense><PdvScreen session={session} /></Suspense></PrintScopeProvider></UnitQueryProvider>;
}
