import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import I18nProvider from "@/i18n/provider";
import publicOrder from "@/messages/pt-BR/public-order.json";
import type { PublicOrderTracking as Tracking } from "@/types/public-order";
import { normalizePublicTracking } from "@/lib/public-order";
import { getTrackingDestination, rememberTrackingDestination, TRACKING_DESTINATION_TTL_MS } from "@/lib/public-order-tracking-destination";
import PublicOrderTrackingRoute from "@/app/pedido/acompanhar/[code]/page";
import PublicOrderTracking from "./PublicOrderTracking";
import { fetchPublicTracking, TRACKING_INTERVAL_MS } from "./usePublicOrderTracking";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const fixture: Tracking = {
  code: "MNG-QATEST", status: "QUOTE", storeName: "Loja Teste", storeSlug: "loja-teste",
  storeAddress: "Rua Loja, 10, Recife", fulfillment: "DELIVERY",
  items: [{ name: "Pizza", quantity: 2, unitPrice: 15, notes: "Sem cebola" }],
  total: 30, depositAmount: 0, remaining: 30,
};

function renderTracking(tracking: Tracking | null = fixture, initialUnavailable = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(<QueryClientProvider client={client}><I18nProvider locale="pt-BR" messages={{ publicOrder }}><PublicOrderTracking code={fixture.code} tracking={tracking} initialUnavailable={initialUnavailable} /></I18nProvider></QueryClientProvider>);
  return { ...view, client };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  sessionStorage.clear();
});

describe("public tracking", () => {
  it("honors the backend price-on-request flag even without an older human flag",()=>{
    const pending=normalizePublicTracking({...fixture,priceOnRequest:true,total:null,depositAmount:null,remaining:null,items:[{name:"Bolo",quantity:1,unitPrice:null}]});
    expect(pending?.priceOnRequest).toBe(true);
    renderTracking(pending);
    expect(screen.getByText(publicOrder.quote.pendingPrice)).toBeTruthy();
    expect(screen.queryByText(/R\$\s*0,00/)).toBeNull();
  });
  it("hides unreviewed symbolic quote price until store confirms",async()=>{
    const pending={...fixture,needsHumanConversation:true,status:"QUOTE",items:[{name:"Bolo",quantity:1,unitPrice:0.01}],total:0.01,remaining:0.01};
    vi.stubGlobal("fetch",vi.fn(async()=>Response.json({...pending,status:"CONFIRMED",total:500,remaining:500,items:[{name:"Bolo",quantity:1,unitPrice:500}]})));
    renderTracking(pending);
    expect(screen.getByText(publicOrder.quote.pendingPrice)).toBeTruthy();
    expect(screen.queryByText(/R\$\s*0,01/)).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:publicOrder.tracking.refresh}));
    expect(await screen.findByRole("heading",{name:publicOrder.tracking.status.CONFIRMED})).toBeTruthy();
    expect(screen.getAllByText(/R\$\s*500,00/).length).toBeGreaterThan(0);
  });
  it("keeps the user's page and items and updates the active step automatically", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async () => Response.json({ ...fixture, status: "IN_PRODUCTION" }));
    vi.stubGlobal("fetch", fetchMock);
    renderTracking();
    expect(screen.getByRole("heading", { name: publicOrder.tracking.status.QUOTE })).toBeTruthy();
    const flow = screen.getByRole("list", { name: publicOrder.tracking.progress });
    expect(within(flow).getAllByRole("listitem")).toHaveLength(5);
    expect(flow.querySelector('[aria-current="step"]')?.textContent).toContain(publicOrder.tracking.steps.QUOTE);
    await act(async () => { await vi.advanceTimersByTimeAsync(TRACKING_INTERVAL_MS + 100); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]).toEqual([expect.stringContaining("/api/backend/public/orders/MNG-QATEST"), expect.objectContaining({ credentials: "omit", cache: "no-store" })]);
    expect(screen.getByRole("heading", { name: publicOrder.tracking.status.IN_PRODUCTION })).toBeTruthy();
    expect(flow.querySelector('[aria-current="step"]')?.textContent).toContain(publicOrder.tracking.steps.IN_PRODUCTION);
    expect(screen.getByText("Pizza")).toBeTruthy();
  });

  it("keeps last valid data after failure and supports refresh recovery", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(Response.json({ ...fixture, status: "READY" }));
    vi.stubGlobal("fetch", fetchMock);
    renderTracking();
    fireEvent.click(screen.getByRole("button", { name: publicOrder.tracking.refresh }));
    expect(await screen.findByText(publicOrder.tracking.stale)).toBeTruthy();
    expect(screen.getByRole("heading", { name: publicOrder.tracking.status.QUOTE })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: publicOrder.tracking.refresh }));
    expect(await screen.findByRole("heading", { name: publicOrder.tracking.status.READY })).toBeTruthy();
  });

  it("conserves the previous order on a 404 after an initial success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 404 })));
    renderTracking();
    fireEvent.click(screen.getByRole("button", { name: publicOrder.tracking.refresh }));
    expect(await screen.findByText(publicOrder.tracking.stale)).toBeTruthy();
    expect(screen.getByRole("heading", { name: publicOrder.tracking.status.QUOTE })).toBeTruthy();
  });

  it("backs off on 429 according to Retry-After, then converges to the terminal stage", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({}, { status: 429, headers: { "Retry-After": "90" } })).mockResolvedValueOnce(Response.json({ ...fixture, status: "DELIVERED" }));
    vi.stubGlobal("fetch", fetchMock);
    renderTracking();
    await act(async () => { await vi.advanceTimersByTimeAsync(TRACKING_INTERVAL_MS + 100); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(publicOrder.tracking.stale)).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(30_100); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("heading", { name: publicOrder.tracking.status.DELIVERED })).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(TRACKING_INTERVAL_MS * 3); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows not found when the initial lookup confirms 404", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 404 })));
    renderTracking(null, true);
    expect(await screen.findByRole("heading", { name: publicOrder.tracking.notFoundTitle })).toBeTruthy();
  });

  it("stops background polling on terminal statuses and hides the normal flow for cancellation", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderTracking({ ...fixture, status: "CANCELLED" });
    expect(screen.queryByRole("list", { name: publicOrder.tracking.progress })).toBeNull();
    expect(screen.getByRole("heading", { name: publicOrder.tracking.status.CANCELLED })).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(TRACKING_INTERVAL_MS * 3); });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("opens real directions only on explicit action, with the locally saved destination", () => {
    rememberTrackingDestination(fixture.code, "Rua Cliente, 72, Recife");
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    renderTracking();
    const destination = screen.getByLabelText(publicOrder.tracking.destination) as HTMLInputElement;
    expect(destination.value).toBe("Rua Cliente, 72, Recife");
    expect(open).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    fireEvent.submit(screen.getByRole("button", { name: publicOrder.tracking.openRoute }).closest("form")!);
    const target = new URL(open.mock.calls[0][0] as string);
    expect(target.origin + target.pathname).toBe("https://www.google.com/maps/dir/");
    expect(target.searchParams.get("origin")).toBe(fixture.storeAddress);
    expect(target.searchParams.get("destination")).toBe(destination.value);
    expect(open.mock.calls[0].slice(1)).toEqual(["_blank", "noopener,noreferrer"]);
  });

  it("shows honest map fallback without leaking a private destination", () => {
    const raw = { ...fixture, storeAddress: null, deliveryAddress: "Rua privada, 99" };
    const normalized = normalizePublicTracking(raw)!;
    expect(JSON.stringify(normalized)).not.toContain("Rua privada");
    renderTracking(normalized);
    expect(screen.getByText(publicOrder.tracking.originUnavailable)).toBeTruthy();
    const link = screen.getByRole("link", { name: publicOrder.tracking.searchStore });
    expect(new URL(link.getAttribute("href")!).searchParams.get("query")).toBe(fixture.storeName);
    expect(screen.queryByRole("button", { name: publicOrder.tracking.openRoute })).toBeNull();
  });

  it("expires local destinations, isolates by order code, and does not use localStorage", () => {
    vi.useFakeTimers();
    rememberTrackingDestination("MNG-QATEST", "Rua Cliente");
    expect(getTrackingDestination("mng-qatest")).toBe("Rua Cliente");
    expect(getTrackingDestination("MNG-OTHER")).toBe("");
    expect(localStorage.length).toBe(0);
    vi.setSystemTime(Date.now() + TRACKING_DESTINATION_TTL_MS + 1);
    expect(getTrackingDestination("MNG-QATEST")).toBe("");
  });

  it("does not display another order when the returned code differs", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...fixture, code: "MNG-OTHER" })));
    await expect(fetchPublicTracking(fixture.code)).rejects.toThrow();
  });

  it("starts the client with the SSR result and no-store, not a stale server cache", async () => {
    const request = vi.fn(async () => Response.json({ ...fixture, status: "CONFIRMED" }));
    vi.stubGlobal("fetch", request);
    const route = await PublicOrderTrackingRoute({ params: Promise.resolve({ code: fixture.code }) });
    expect(request).toHaveBeenCalledWith(expect.stringContaining("/public/orders/MNG-QATEST"), expect.objectContaining({ cache: "no-store" }));
    expect(route.props).toMatchObject({ code: fixture.code, tracking: { status: "CONFIRMED" }, initialUnavailable: false });
  });

  it("keeps an unavailable order distinct from a confirmed not-found response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 503 })));
    renderTracking(null, true);
    await waitFor(() => expect(screen.getByRole("heading", { name: publicOrder.tracking.unavailableTitle })).toBeTruthy());
    expect(screen.queryByText(publicOrder.tracking.notFoundBody)).toBeNull();
  });
});
