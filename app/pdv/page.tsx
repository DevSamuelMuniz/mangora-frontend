import { Suspense } from "react";
import { redirect } from "next/navigation";

import UnitQueryProvider from "@/components/providers/UnitQueryProvider";
import PdvScreen from "@/components/pdv/PdvScreen";
import { getCurrentSession } from "@/lib/auth/server";
import { PrintScopeProvider } from "@/lib/printing/scope";

export const metadata = {
    title: "PDV",
    robots: { index: false, follow: false },
};

export default async function PdvPage() {
    const session = await getCurrentSession();
    if (!session) redirect("/login");
    if (session.company.accessBlocked) redirect("/assinatura/cobrancas");

    return <UnitQueryProvider key={session.user.id+":"+session.company.id} scope={{userId:session.user.id,companyId:session.company.id}} tradeName={session.company.tradeName}><PrintScopeProvider companyId={session.company.id}><Suspense><PdvScreen session={session} /></Suspense></PrintScopeProvider></UnitQueryProvider>;
}
