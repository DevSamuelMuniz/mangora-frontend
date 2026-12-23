import {afterEach,describe,expect,it,vi} from "vitest";
import {act,cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {useQuery} from "@tanstack/react-query";
import UnitQueryProvider from "./UnitQueryProvider";
import {apiRequest} from "@/lib/api/client";
import {beginUnitTransition,endUnitTransition,notifyContextChanged} from "@/lib/auth/unit-scope";
import {useSwitchCompany} from "@/features/units/hooks/useUnits";
import {createTranslator} from "@/i18n/runtime";
import units from "@/messages/pt-BR/units.json";

vi.mock("@/i18n/provider",()=>({useT:()=>createTranslator({units})}));
const A={userId:"owner",companyId:"pizza"},B={userId:"owner",companyId:"cake"};
function Catalog(){
  const result=useQuery({queryKey:["products"],queryFn:()=>apiRequest<{name:string}[]>("/products")});
  return <div>{result.data?.map(item=><span key={item.name}>{item.name}</span>)}</div>;
}
afterEach(()=>{cleanup();endUnitTransition();vi.unstubAllGlobals();});
describe("per-store query cache",()=>{
  it("remounts identical query keys without a previous catalog flash",async()=>{
    let release!:(response:Response)=>void;
    const fetchMock=vi.fn((_:string,init:RequestInit)=>{
      const headers=new Headers(init.headers);
      return headers.get("x-expected-company-id")==="pizza" ? Promise.resolve(Response.json([{name:"Pizza DEMO"}])) : new Promise<Response>(resolve=>{release=resolve;});
    });
    vi.stubGlobal("fetch",fetchMock);
    const view=render(<UnitQueryProvider key="pizza" scope={A}><Catalog/></UnitQueryProvider>);
    expect(await screen.findByText("Pizza DEMO")).toBeTruthy();
    view.rerender(<UnitQueryProvider key="cake" scope={B}><Catalog/></UnitQueryProvider>);
    expect(screen.queryByText("Pizza DEMO")).toBeNull();
    await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(2));
    release(Response.json([{name:"Cake DEMO"}]));
    expect(await screen.findByText("Cake DEMO")).toBeTruthy();
    expect(screen.queryByText("Pizza DEMO")).toBeNull();
  });
});
describe("branded store transition",()=>{
  it("shows the destination, keeps previous store inert and preserves the name after confirmation",()=>{
    render(<UnitQueryProvider scope={A} tradeName="Pizzaria"><button>Operação anterior</button></UnitQueryProvider>);
    act(()=>beginUnitTransition("Confeitaria"));
    expect(screen.getByRole("heading",{name:"Entrando na loja Confeitaria"})).toBeTruthy();
    expect(screen.getByRole("img",{name:"Mangora"})).toBeTruthy();
    expect(screen.queryByRole("button",{name:"Operação anterior"})).toBeNull();
    expect(screen.getByText("Operação anterior").closest("[inert]")).toBeTruthy();
    act(()=>notifyContextChanged());
    expect(screen.getByRole("heading",{name:"Entrando na loja Confeitaria"})).toBeTruthy();
    act(()=>endUnitTransition());
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button",{name:"Operação anterior"})).toBeTruthy();
  });

  it("uses generic copy for a transition with no verified destination",()=>{
    render(<UnitQueryProvider scope={A} tradeName="Pizzaria"><button>Operação anterior</button></UnitQueryProvider>);
    act(()=>beginUnitTransition("Confeitaria"));
    act(()=>beginUnitTransition());
    expect(screen.getByRole("heading",{name:"Carregando sua loja…"})).toBeTruthy();
    expect(screen.queryByText(/Entrando na loja/)).toBeNull();
  });

  it("sends only membership id and restores the previous store on a rejected switch",async()=>{
    let release!:(response:Response)=>void;
    const fetchMock=vi.fn<(url:string,init:RequestInit)=>Promise<Response>>(()=>new Promise<Response>(resolve=>{release=resolve;}));
    vi.stubGlobal("fetch",fetchMock);
    function Switcher(){
      const mutation=useSwitchCompany();
      return <button onClick={()=>mutation.mutate({membershipId:"member-b",tradeName:"Confeitaria"})}>Acessar Confeitaria</button>;
    }
    render(<UnitQueryProvider scope={A} tradeName="Pizzaria"><Switcher/></UnitQueryProvider>);
    fireEvent.click(screen.getByRole("button",{name:"Acessar Confeitaria"}));
    expect(await screen.findByRole("heading",{name:"Entrando na loja Confeitaria"})).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({membershipId:"member-b"});
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("x-expected-company-id")).toBe("pizza");
    release(Response.json({message:"Sem acesso"},{status:403}));
    expect(await screen.findByRole("button",{name:"Acessar Confeitaria"})).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
