// Real dashboard components, captured with deterministic sample data and no customer data.
import MetricCard from "@/components/dashboard/MetricCard";
import SalesChart from "@/components/dashboard/SalesChart";
import RecentSales from "@/components/dashboard/RecentSales";
import LowStock from "@/components/dashboard/LowStock";
import { CircleDollarSign, ShoppingBag, TrendingUp, Users } from "lucide-react";
import type { DashboardData } from "@/types/analytics";
const chart = { label: "7 dias", description: "Dados demonstrativos", revenue: 7840, variation: 8.2, data: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((label, index) => ({ label, value: [720, 1080, 960, 1320, 1160, 1680, 920][index] })) };
const sales: DashboardData["recentSales"] = ["Cliente de exemplo A", "Cliente de exemplo B", "Cliente de exemplo C"].map((customerName, index) => ({ id: `demo-${index}`, number: 1024 + index, code: `#${1024 + index}`, customerName, total: [189.9, 75, 42][index], status: "COMPLETED", createdAt: "2026-11-25T13:30:00Z" }));
const stock: DashboardData["lowStock"] = [{ id: "demo-stock", name: "Camiseta básica", sku: "CAM-001", stock: 3, reservedStock: 0, availableStock: 3, minimumStock: 5 }];
export default function ProductCapture() {
  return <section id="real-product-capture" className="mangora-app mangora-dashboard" style={{ width: 1360, height: 820, padding: 32, background: "#f4f5f1", overflow: "hidden" }}>
    <p className="text-xs font-bold uppercase tracking-widest text-orange-700">Visão geral · Dados demonstrativos</p><h1 className="mt-2 text-3xl font-black text-slate-950">Olá, sua loja está por aqui.</h1><p className="mt-2 text-sm text-slate-500">Acompanhe o movimento do seu negócio em um só lugar.</p>
    <div className="mt-6 grid grid-cols-4 gap-4"><MetricCard title="Faturamento" value="R$ 1.840,00" description="Vendas de exemplo" icon={CircleDollarSign} /><MetricCard title="Vendas" value="24" description="Atendimentos de exemplo" icon={ShoppingBag} /><MetricCard title="Ticket médio" value="R$ 76,67" description="Valor médio por venda" icon={TrendingUp} /><MetricCard title="Clientes ativos" value="128" description="Cadastros de exemplo" icon={Users} /></div>
    <div className="mt-5 grid grid-cols-[1.2fr_1fr] gap-5"><SalesChart charts={{ "7d": chart, "30d": chart, "90d": chart }} /><div className="space-y-4"><RecentSales canOperate sales={sales} /><LowStock products={stock} /></div></div>
  </section>;
}
