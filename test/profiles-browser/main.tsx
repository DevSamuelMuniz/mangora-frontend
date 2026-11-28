import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import I18nProvider from "@/i18n/provider";
import navigation from "@/messages/pt-BR/navigation.json";
import dashboard from "@/messages/pt-BR/dashboard.json";
import settings from "@/messages/pt-BR/settings.json";
import common from "@/messages/pt-BR/common.json";
import Sidebar from "@/components/dashboard/Sidebar";
import BusinessProfileProvider from "@/components/dashboard/BusinessProfileProvider";
import QuickActions from "@/components/dashboard/QuickActions";
import type { AuthSession, MembershipRole } from "@/lib/auth/types";
import "../../app/globals.css";
const role = new URLSearchParams(location.search).get("role") || "OWNER";
const session = { user: { id: "demo", email: "demo@example.test" }, membership: { role: role as MembershipRole }, company: { id: "unit-demo", tradeName: "Minha unidade", segment: "MARKET" } } as AuthSession;
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
function App() {
  const [open, setOpen] = useState(true);
  return <div className="mangora-app min-h-screen bg-slate-50"><Sidebar open={open} onClose={() => setOpen(false)} session={session} simpleMode={false} /><main className="p-6 lg:ml-64"><button onClick={() => setOpen(true)} type="button">Abrir menu</button><h1 className="my-5 text-2xl font-bold">Operação da unidade</h1><QuickActions /></main></div>;
}
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={client}><I18nProvider locale="pt-BR" messages={{ navigation, dashboard, common, settings }}><BusinessProfileProvider session={session}><App /></BusinessProfileProvider></I18nProvider></QueryClientProvider>);
