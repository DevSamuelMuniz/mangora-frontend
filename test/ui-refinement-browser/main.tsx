// Real application components, isolated API fixtures, no production data.
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CircleDollarSign, ShoppingBag, Users, TrendingUp } from "lucide-react";
import I18nProvider from "@/i18n/provider";
import common from "@/messages/pt-BR/common.json";
import dashboard from "@/messages/pt-BR/dashboard.json";
import navigation from "@/messages/pt-BR/navigation.json";
import settings from "@/messages/pt-BR/settings.json";
import products from "@/messages/pt-BR/products.json";
import pdv from "@/messages/pt-BR/pdv.json";
import forms from "@/messages/pt-BR/forms.json";
import landing from "@/messages/pt-BR/landing.json";
import labels from "@/messages/pt-BR/labels.json";
import workspace from "@/messages/pt-BR/workspace.json";
import units from "@/messages/pt-BR/units.json";
import publicOrder from "@/messages/pt-BR/public-order.json";
import PublicOrderPage from "@/components/public-order/PublicOrderPage";
import PublicOrderSettings from "@/components/public-order/PublicOrderSettings";
import type { PublicStorePageData } from "@/types/public-order";
import UnitQueryProvider from "@/components/providers/UnitQueryProvider";
import { ToastProvider } from "@/components/ui/toast";
import { OperationPasswordProvider } from "@/components/ui/OperationPasswordProvider";
import { PrintScopeProvider } from "@/lib/printing/scope";
import { isSalesChannelTab, SALES_CHANNELS, WORKSPACE_HOME, workspaceForPath } from "@/lib/workspaces";
import Sidebar from "@/components/dashboard/Sidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import MetricCard from "@/components/dashboard/MetricCard";
import SalesOperations from "@/components/dashboard/SalesOperations";
import SalesChart from "@/components/dashboard/SalesChart";
import ProductCatalog from "@/components/products/ProductCatalog";
import SettingsPanel from "@/components/settings/SettingsPanel";
import PdvScreen from "@/components/pdv/PdvScreen";
import ModalDialog from "@/components/ui/ModalDialog";
import type { AuthSession } from "@/lib/auth/types";
import "../../app/globals.css";
const sourceSession = { user: { id: "demo", name: "Marina Costa", email: "marina@example.test" }, membership: { id: "membership-demo", role: "OWNER" }, company: { id: "unit-demo", tradeName: "Mercado da Vila", segment: "MARKET", subscriptionPlan: "BUSINESS", accessBlocked: false }, security: {} } as AuthSession;
const scopedFixture = document.cookie.split("; ").find((value) => value.startsWith("qa-unit="));
const session: AuthSession = scopedFixture === "qa-unit=unit-cake" ? {
  ...sourceSession,
  membership: { id: "membership-cake", role: "SELLER" },
  company: {
    ...sourceSession.company,
    id: "unit-cake",
    tradeName: "Confeitaria",
    segment: "RESTAURANT",
    modules: { pos: false, orders: false, scheduledOrders: false },
    subscriptionPlan: "START",
  },
} : sourceSession;
const chart = { label: "7 dias", description: "Dados demonstrativos", revenue: 7840, variation: 8.2, data: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((label,index) => ({ label, value: [720,1080,960,1320,1160,1680,920][index] })) };
function App() {
  const workspace = workspaceForPath(location.pathname);
  const section = new URLSearchParams(location.search).get("secao");
  const [open,setOpen]=useState(false);
  const [simple,setSimple]=useState(false);
  const [dialog,setDialog]=useState(false);
  if (location.pathname === "/pdv") return <PdvScreen session={session} />;
  return <div className="mangora-app min-h-screen"><Sidebar workspace={workspace} open={open} onClose={() => setOpen(false)} session={session} simpleMode={simple} />
    <div className="mangora-workspace lg:pl-64"><DashboardHeader workspace={workspace} onOpenSidebar={() => setOpen(true)} session={session} simpleMode={simple} onSimpleModeChange={setSimple} />
      <main className="mangora-content px-4 py-5 sm:px-6 lg:px-8"><div className="mx-auto max-w-[1600px]">
        {location.pathname === WORKSPACE_HOME.sales && <SalesOperations company={session.company} role={session.membership.role} />}
        {location.pathname === "/produtos" ? <ProductCatalog /> : location.pathname === "/configuracoes" ? <SettingsPanel showSalesChannels /> : location.pathname === SALES_CHANNELS ? <SettingsPanel initialTab={isSalesChannelTab(section) ? section : "publicLink"} commercial /> : <>
          <div className="mangora-dashboard-intro flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-bold text-slate-950">Bom dia, Marina.</h1><p className="mt-2 text-sm text-slate-500">Acompanhe as vendas e a operação do seu mercado.</p></div><button type="button" onClick={() => setDialog(true)} className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700">Revisar formulário</button></div>
          <div className="my-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><MetricCard title="Faturamento" value="R$ 1.840,00" description="Receita de hoje" variation="8,2%" trend="up" icon={CircleDollarSign} /><MetricCard title="Vendas" value="24" description="Vendas concluídas" icon={ShoppingBag} /><MetricCard title="Ticket médio" value="R$ 76,67" description="Valor médio por venda" icon={TrendingUp} /><MetricCard title="Clientes ativos" value="128" description="Clientes cadastrados" icon={Users} /></div>
          <SalesChart charts={{ "7d":chart,"30d":chart,"90d":chart }} />
        </>}
      </div></main></div>
    {dialog && <ModalDialog title="Conferir dados da unidade" onClose={() => setDialog(false)}><form noValidate onSubmit={event => { event.preventDefault(); setDialog(false); }} className="space-y-4"><label className="block text-sm font-semibold">Nome da unidade<input name="name" defaultValue="Mercado da Vila" className="mt-2 h-11 w-full rounded-xl border border-slate-300 px-3" /></label><label className="block text-sm font-semibold">Contato<input aria-invalid="true" aria-describedby="contact-error" className="mt-2 h-11 w-full rounded-xl border border-red-300 px-3" /></label><p id="contact-error" className="text-sm text-red-700">Informe um contato válido.</p><button type="button" disabled className="h-11 rounded-xl border border-slate-200 px-4">Indisponível</button><button type="submit" className="ml-3 h-11 rounded-xl bg-orange-600 px-4 font-semibold text-white">Salvar alterações</button></form></ModalDialog>}
  </div>;
}
const publicFixture:PublicStorePageData={
  store:{name:"Confeitaria Demo",slug:"qa-demo",segment:"RESTAURANT"},
  config:{enabled:true,scheduleMode:"HIDDEN",fulfillmentOptions:["PICKUP"],cakeDetailItemIds:["wedding"],
    questions:[{id:"q-topo",label:"Quer topo personalizado?",type:"boolean",required:true,helpText:null,options:[],appliesTo:{itemIds:["kit"],categories:[],eventTypes:[]}},
    {id:"q-frase",label:"Frase do topo",type:"text",required:true,options:[],helpText:null,appliesTo:{itemIds:["kit"],categories:[],eventTypes:[]},showWhen:{questionId:"q-topo",values:["true"]}}]},
  items:[{id:"kit",name:"Kit simples",category:"Kits",price:45,options:[]},{id:"wedding",name:"Bolo de casamento",category:"Bolos de festa",price:0.01,priceOnRequest:true,options:[]}],
  addons:[]
};
const queryClient=new QueryClient({ defaultOptions:{queries:{retry:false}} });
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={queryClient}><I18nProvider locale="pt-BR" messages={{common,dashboard,navigation,settings,products,pdv,forms,labels,workspace,landing,units,publicOrder}}><ToastProvider><OperationPasswordProvider><PrintScopeProvider companyId="unit-demo">{location.pathname === "/qa-public-order" ? <PublicOrderPage data={publicFixture}/> : location.pathname === "/qa-public-settings" ? <div className="mangora-app min-h-screen lg:pl-64"><PublicOrderSettings/></div> : (location.pathname === "/qa-store-transition" || scopedFixture) ? <UnitQueryProvider scope={{userId:session.user.id,companyId:session.company.id}} tradeName={session.company.tradeName}><App /></UnitQueryProvider> : <App />}</PrintScopeProvider></OperationPasswordProvider></ToastProvider></I18nProvider></QueryClientProvider>);
