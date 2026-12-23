import {afterEach, describe, expect, it, vi} from "vitest";
import {activateUnitScope} from "@/lib/auth/unit-scope";
import {apiRequest} from "@/lib/api/client";
import {cacheRead,cacheWrite,enqueueMutation,queueList,removeQueued} from "./engine";
import {flushPending} from "./sync";

const A={userId:"owner",companyId:"pizzaria"};
const B={userId:"owner",companyId:"confeitaria"};
const OTHER={userId:"other",companyId:"pizzaria"};
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
describe("store scoped offline data",()=>{
  it("does not reuse catalog, supplies, or sales cache across stores or accounts",async()=>{
    for(const path of ["/products","/supplies","/sales","/financial/transactions","/stock"]){
      await cacheWrite(path,{store:"pizza"},A);
      expect(await cacheRead(path,B)).toBeUndefined();
      expect(await cacheRead(path,OTHER)).toBeUndefined();
      expect(await cacheRead(path,null)).toBeUndefined();
      await cacheWrite(path,{store:"cake"},B);
      expect(await cacheRead(path,A)).toEqual({store:"pizza"});
      expect(await cacheRead(path,B)).toEqual({store:"cake"});
    }
  });
  it("replays only this user and store, carrying the original authenticated scope",async()=>{
    await enqueueMutation("POST","/sales","pizza",A);
    await enqueueMutation("POST","/sales","cake",B);
    const deactivate=activateUnitScope(B);
    const fetchMock=vi.fn(async()=>new Response(null,{status:204}));
    vi.stubGlobal("fetch",fetchMock);
    try{
      expect(await flushPending()).toEqual({synced:1,failed:0});
      expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/backend/sales",expect.objectContaining({body:"cake",headers:expect.objectContaining({"x-expected-company-id":B.companyId,"x-expected-user-id":B.userId})}));
      expect(await queueList(B)).toHaveLength(0);
      expect(await queueList(A)).toHaveLength(1);
      expect(await queueList(OTHER)).toHaveLength(0);
    }finally{deactivate();for(const item of await queueList(A)) await removeQueued(item.id);}
  });
  it("preserves a pending sale on a scope conflict instead of deleting it",async()=>{
    await enqueueMutation("POST","/sales","cake",B);
    const deactivate=activateUnitScope(B);
    vi.stubGlobal("fetch",vi.fn(async()=>Response.json({code:"UNIT_SCOPE_MISMATCH"},{status:409})));
    try{expect(await flushPending()).toEqual({synced:0,failed:1});expect(await queueList(B)).toHaveLength(1);}
    finally{deactivate();for(const item of await queueList(B)) await removeQueued(item.id);}
  });
  it("rejects an in-flight response from the previous store",async()=>{
    let finish!:(response:Response)=>void;
    const fetchMock=vi.fn(()=>new Promise<Response>(resolve=>{finish=resolve;}));
    vi.stubGlobal("fetch",fetchMock);
    const deactivate=activateUnitScope(A);
    const pending=apiRequest("/products");
    expect(fetchMock).toHaveBeenCalledWith("/api/backend/products",expect.objectContaining({headers:expect.objectContaining({"x-expected-company-id":"pizzaria","x-expected-user-id":"owner"})}));
    deactivate();
    const release=activateUnitScope(B);
    finish(Response.json([{name:"Old pizza"}]));
    try{await expect(pending).rejects.toMatchObject({code:"UNIT_SCOPE_MISMATCH"});}
    finally{release();}
  });
});