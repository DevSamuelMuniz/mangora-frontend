import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import publicOrder from "@/messages/pt-BR/public-order.json";
import scheduledOrders from "@/messages/pt-BR/scheduled-orders.json";
import type {ScheduledOrder} from "@/types/scheduled-order";
import ScheduledOrderForm from "./ScheduledOrderForm";

vi.mock("next/navigation",()=>({useRouter:()=>({push:vi.fn()})}));
vi.mock("@/features/customers/hooks/useCustomers",()=>({useCustomers:()=>({data:[]})}));
vi.mock("@/features/products/hooks/useProducts",()=>({useProducts:()=>({data:[]})}));
vi.mock("@/features/employees/hooks/useEmployees",()=>({useEmployees:()=>({data:[]})}));
const pending:ScheduledOrder={
  id:"test",code:"TEST",customerName:"Test only",scheduledFor:"2027-06-01T15:00:00Z",
  fulfillment:"PICKUP",status:"QUOTE",total:0,depositPaid:0,balanceDue:0,checklist:[],
  needsHumanConversation:true,priceReviewPending:true,
  items:[{id:"one",productId:"cake",description:"Bolo de festa",quantity:2,unitPrice:0},
    {id:"two",productId:"sweets",description:"Doces",quantity:3,unitPrice:0.01}],
};
afterEach(cleanup);
describe("operator quote review",()=>{
  it("requires real prices for each line, sends exact amounts and leaves status/markers server-side",async()=>{
    const save=vi.fn(async(_payload:unknown)=>{ void _payload; });
    render(<I18nProvider locale="pt-BR" messages={{publicOrder,scheduledOrders}}><ScheduledOrderForm initial={pending} busy={false} onCancel={()=>{}} onSubmit={save}/></I18nProvider>);
    const prices=screen.getAllByRole("textbox",{name:scheduledOrders.unitPrice});
    fireEvent.change(prices[0],{target:{value:"250.50"}});
    fireEvent.click(screen.getByRole("button",{name:scheduledOrders.save}));
    expect(screen.getByRole("alert").textContent).toContain(publicOrder.quote.invalidReviewPrice);
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(prices[1],{target:{value:"12,35"}});
    fireEvent.click(screen.getByRole("button",{name:scheduledOrders.save}));
    await waitFor(()=>expect(save).toHaveBeenCalledTimes(1));
    const payload=save.mock.calls[0]?.[0] as unknown;
    expect(payload).toEqual(expect.objectContaining({total:538.05,items:[expect.objectContaining({productId:"cake",unitPrice:250.5,quantity:2}),expect.objectContaining({productId:"sweets",unitPrice:12.35,quantity:3})]}));
    expect(payload).not.toHaveProperty("status");
    expect(payload).not.toHaveProperty("priceReviewPending");
    expect(payload).not.toHaveProperty("needsHumanConversation");
  });
});