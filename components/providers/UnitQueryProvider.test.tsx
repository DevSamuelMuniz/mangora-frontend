import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,screen,waitFor} from "@testing-library/react";
import {useQuery} from "@tanstack/react-query";
import UnitQueryProvider from "./UnitQueryProvider";
import {apiRequest} from "@/lib/api/client";
const A={userId:"owner",companyId:"pizza"},B={userId:"owner",companyId:"cake"};
function Catalog(){
  const result=useQuery({queryKey:["products"],queryFn:()=>apiRequest<{name:string}[]>("/products")});
  return <div>{result.data?.map(item=><span key={item.name}>{item.name}</span>)}</div>;
}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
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