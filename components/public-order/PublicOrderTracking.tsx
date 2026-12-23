"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Check, ChefHat, CircleAlert, ClipboardList, MapPin, MessageCircle, PackageCheck, PackageSearch, RefreshCw, ShoppingBag, Store, Truck } from "lucide-react";

import BrandLogo from "@/components/brand/BrandLogo";
import { useFormatters, useT } from "@/i18n/provider";
import { whatsappUrl } from "@/lib/scheduled-orders";
import { getTrackingDestination } from "@/lib/public-order-tracking-destination";
import type { PublicOrderTracking as Tracking } from "@/types/public-order";
import usePublicOrderTracking, { isTerminalTracking } from "./usePublicOrderTracking";

const FLOW = [
  { status: "QUOTE", icon: ClipboardList },
  { status: "CONFIRMED", icon: Check },
  { status: "IN_PRODUCTION", icon: ChefHat },
  { status: "READY", icon: PackageCheck },
  { status: "DELIVERED", icon: Truck },
] as const;
const displayFont = "font-[family-name:var(--font-bricolage)]";
const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#193511] disabled:cursor-default disabled:opacity-60";
const panel = "rounded-[1.25rem] border border-[#193511]/10 bg-white p-4 shadow-sm sm:p-6";
const subscribeToDestination = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

function DeliveryRoute({ tracking }: { tracking: Tracking }) {
  const t = useT();
  const stored = useSyncExternalStore(subscribeToDestination, () => getTrackingDestination(tracking.code), () => "");
  const [edited, setEdited] = useState<string | null>(null);
  const address = edited ?? stored;
  const origin = tracking.storeAddress?.trim();
  const storeLabel = tracking.storeName?.trim();
  const delivery = tracking.fulfillment === "DELIVERY";
  const search = origin ?? storeLabel;
  const mapUrl = search ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(search) : null;

  if (tracking.fulfillment !== "DELIVERY" && tracking.fulfillment !== "PICKUP") return null;
  return (
    <section className={panel} aria-labelledby="tracking-route">
      <h2 id="tracking-route" className={"flex items-center gap-2 text-xl font-extrabold text-[#193511] " + displayFont}>
        <MapPin className="size-5 text-[#193511]" aria-hidden /> {t(delivery ? "publicOrder.tracking.routeTitle" : "publicOrder.tracking.pickupTitle")}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-[#42574a]">{t("publicOrder.tracking.routeHint")}</p>
      <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#193511]/10 bg-[#f4f6f3] p-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#193511] text-white"><Store className="size-5" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.7rem] font-extrabold uppercase tracking-wider text-[#42574a]">{t("publicOrder.tracking.store")}</p>
            <p className="break-words text-sm font-extrabold text-[#193511]">{storeLabel ?? t("publicOrder.tracking.store")}</p>
            <p className="break-words text-xs leading-5 text-[#42574a]">{origin ?? t("publicOrder.tracking.originUnavailable")}</p>
          </div>
        </div>
        {delivery && (
          <>
            <div className="ml-5 h-7 w-0 border-l-2 border-dashed border-[#849A55]" aria-hidden />
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#F89E09] text-[#193511]"><MapPin className="size-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.7rem] font-extrabold uppercase tracking-wider text-[#42574a]">{t("publicOrder.tracking.destination")}</p>
                <p className="break-words text-sm font-extrabold text-[#193511]">{t("publicOrder.tracking.destinationLocal")}</p>
                {!origin && <p className="text-xs leading-5 text-[#42574a]">{t("publicOrder.tracking.routeUnavailable")}</p>}
              </div>
            </div>
          </>
        )}
      </div>
      {delivery && origin ? (
        <form className="mt-4 space-y-3" noValidate autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            if (!address.trim()) return;
            const params = new URLSearchParams({ api: "1", origin, destination: address.trim() });
            window.open("https://www.google.com/maps/dir/?" + params.toString(), "_blank", "noopener,noreferrer");
          }}>
          <label className="block text-sm font-extrabold text-[#193511]" htmlFor="tracking-destination">{t("publicOrder.tracking.destination")}</label>
          <input id="tracking-destination" name="destination" value={address} maxLength={300} required autoComplete="off" onChange={(event) => setEdited(event.target.value)} placeholder={t("publicOrder.tracking.destinationPlaceholder")} className="w-full min-h-12 rounded-xl border border-[#193511]/30 px-3 py-2 text-base outline-none focus:ring-2 focus:ring-[#F89E09]" />
          <p className="text-xs leading-5 text-[#42574a]">{t("publicOrder.tracking.mapPrivacy")}</p>
          <button type="submit" disabled={!address.trim()} className={button + " w-full bg-[#193511] text-white hover:bg-[#29463B]"}>{t("publicOrder.tracking.openRoute")} <ArrowUpRight className="size-4" aria-hidden /></button>
        </form>
      ) : mapUrl && (
        <a href={mapUrl} target="_blank" rel="noreferrer noopener" className={button + " mt-4 w-full border border-[#193511]/20 bg-white text-[#193511] hover:bg-[#f4f6f3]"}>
          {t(origin ? "publicOrder.tracking.openMap" : "publicOrder.tracking.searchStore")} <ArrowUpRight className="size-4" aria-hidden />
        </a>
      )}
    </section>
  );
}

export default function PublicOrderTracking({ code, tracking: initial, initialUnavailable = false }: { code: string; tracking: Tracking | null; initialUnavailable?: boolean }) {
  const t = useT();
  const { formatCurrency, formatDateTime } = useFormatters();
  const query = usePublicOrderTracking(code, initial, initialUnavailable);
  const tracking = query.data;
  const refreshButton = (
    <button type="button" disabled={query.isFetching} onClick={() => void query.refetch({ cancelRefetch: false })} className={button + " shrink-0 border border-[#193511]/20 bg-white text-[#193511] hover:bg-[#f4f6f3]"}>
      <RefreshCw className={"size-4 " + (query.isFetching ? "motion-safe:animate-spin" : "")} aria-hidden />
      {t("publicOrder.tracking.refresh")}
    </button>
  );

  if (!tracking) {
    const unavailable = query.isError || tracking === undefined;
    return (
      <main className="min-h-screen bg-[#FBF2E4] font-[family-name:var(--font-manrope)] text-[#161916]">
        <section className="mx-auto max-w-xl px-4 py-16 text-center">
          <PackageSearch className="mx-auto size-14 text-[#193511]" aria-hidden />
          <h1 className={"mt-4 text-3xl font-extrabold text-[#193511] " + displayFont}>
            {t(query.isPending && query.isFetching ? "publicOrder.tracking.loading" : unavailable ? "publicOrder.tracking.unavailableTitle" : "publicOrder.tracking.notFoundTitle")}
          </h1>
          <p className="mt-3 leading-7 text-[#42574a]">
            {t(unavailable ? "publicOrder.tracking.unavailableBody" : "publicOrder.tracking.notFoundBody")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {unavailable && refreshButton}
            <Link href="/" className={button + " bg-[#193511] text-white hover:bg-[#29463B]"}>{t("publicOrder.notFound.home")}</Link>
          </div>
        </section>
      </main>
    );
  }

  const cancelled = tracking.status === "CANCELLED";
  const pendingQuote=tracking.priceOnRequest===true||(tracking.needsHumanConversation===true&&(tracking.status==="QUOTE"||tracking.status==="CANCELLED"));
  const terminal = isTerminalTracking(tracking.status);
  const currentIndex = FLOW.findIndex(({ status }) => status === tracking.status);
  const statusLabel = cancelled || currentIndex >= 0 ? t(`publicOrder.tracking.status.${tracking.status}`) : t("publicOrder.tracking.unknownStatus");
  const whatsapp = tracking.whatsappUrl ?? whatsappUrl(tracking.whatsapp,
    "Olá" + (tracking.storeName ? ", " + tracking.storeName : "") + "! Quero saber do meu pedido " + tracking.code + ".");
  const prettyDate = tracking.scheduledFor ? new Date(tracking.scheduledFor) : null;

  return (
    <main className="min-h-screen bg-[#FBF2E4] font-[family-name:var(--font-manrope)] text-[#161916]">
      <header className="bg-[#193511] text-[#FBF2E4]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#F89E09]">{t("publicOrder.tracking.title")}</p>
            <h1 className={"mt-1 break-words text-2xl font-extrabold " + displayFont}>{t("publicOrder.tracking.code", { code: tracking.code })}</h1>
            {tracking.storeName && <p className="mt-0.5 break-words text-sm font-semibold text-[#FBF2E4]/80">{tracking.storeName}</p>}
          </div>
          <span className="shrink-0 rounded-xl bg-white px-2 py-1"><BrandLogo className="h-6" priority /></span>
        </div>
      </header>

      <div className="mx-auto grid max-w-3xl gap-4 px-3 py-5 sm:px-6 sm:py-8">
        <section className={panel} aria-labelledby="tracking-status">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#42574a]">
                <span aria-hidden className={"size-2 rounded-full " + (cancelled ? "bg-red-600" : terminal ? "bg-[#147a45]" : "bg-[#F89E09]")} />
                {t("publicOrder.tracking.currentStage")}
              </p>
              <h2 id="tracking-status" aria-live="polite" className={"mt-1 text-3xl font-black leading-tight " + displayFont + (cancelled ? " text-red-800" : " text-[#193511]")}>{statusLabel}</h2>
              <p className="mt-2 text-sm font-semibold text-[#42574a]">{t(terminal ? "publicOrder.tracking.ended" : "publicOrder.tracking.liveHint")}</p>
            </div>
            {refreshButton}
          </div>
          {query.isError && (
            <p role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{t("publicOrder.tracking.stale")}</p>
          )}
          {!cancelled && currentIndex >= 0 && (
            <ol className="mt-7 grid grid-cols-5 gap-0.5" aria-label={t("publicOrder.tracking.progress")}>
              {FLOW.map(({ status, icon: Icon }, index) => {
                const past = index < currentIndex;
                const active = index === currentIndex;
                const final = active && terminal;
                return (
                  <li key={status} className="relative min-w-0 text-center" aria-current={active ? "step" : undefined}>
                    {index < FLOW.length - 1 && <span aria-hidden className={"absolute left-1/2 top-5 z-0 h-1 w-full rounded-full " + (past ? "bg-[#147a45]" : "bg-[#dce5d9]")} />}
                    <span className={"relative z-10 mx-auto grid size-10 place-items-center rounded-full border-2 sm:size-11 " + (active && !final ? "border-[#193511] bg-[#F89E09] text-[#193511] ring-2 ring-[#F89E09]/30 ring-offset-2" : past || final ? "border-[#147a45] bg-[#147a45] text-white" : "border-[#dce5d9] bg-white text-[#73806f]")}>
                      {final ? <Check className="size-[18px] sm:size-5" aria-hidden /> : <Icon className="size-[18px] sm:size-5" aria-hidden />}
                    </span>
                    <span className={"mt-2 block break-words px-0.5 text-[0.65rem] leading-tight sm:text-xs " + (active ? "font-black text-[#193511]" : past ? "font-bold text-[#193511]" : "font-semibold text-[#59685d]")}>
                      {t(`publicOrder.tracking.steps.${status}`)}
                    </span>
                    {past && <span className="sr-only">{t("publicOrder.tracking.stepComplete")}</span>}
                  </li>
                );
              })}
            </ol>
          )}
          {prettyDate && !Number.isNaN(prettyDate.getTime()) && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-1 rounded-xl border border-[#193511]/10 bg-[#f4f6f3] px-3 py-3 text-sm font-semibold text-[#42574a]">
              <span>{t("publicOrder.tracking.when")}</span><time dateTime={tracking.scheduledFor!} className="font-black text-[#193511]">{formatDateTime(prettyDate)}</time>
            </div>
          )}
        </section>

        <DeliveryRoute key={tracking.code} tracking={tracking} />

        <section className={panel} aria-labelledby="tracking-items">
          <h2 id="tracking-items" className={"flex items-center gap-2 text-xl font-extrabold text-[#193511] " + displayFont}><ShoppingBag className="size-5" aria-hidden />{t("publicOrder.tracking.items")}</h2>
          {tracking.items.length > 0 && <ul className="mt-3 divide-y divide-[#193511]/10">
            {tracking.items.map((item, index) => (
              <li key={item.name + "-" + index} className="flex min-w-0 items-start justify-between gap-3 py-3 text-sm font-bold">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid min-h-8 min-w-8 shrink-0 place-items-center rounded-lg bg-[#F89E09]/20 px-1 text-sm font-black text-[#193511]">{item.quantity}×</span>
                  <div className="min-w-0">
                    <p className="break-words leading-6">{item.name}</p>
                    {item.notes && <p className="break-words text-xs font-semibold leading-5 text-[#42574a]">{item.notes}</p>}
                  </div>
                </div>
                {!pendingQuote&&item.unitPrice != null && <span className="shrink-0 font-black text-[#193511]">{formatCurrency(item.unitPrice * item.quantity)}</span>}
              </li>
            ))}
          </ul>}
          {pendingQuote?<div className="mt-4 rounded-xl bg-[#FBF2E4] p-3"><p className="font-extrabold text-[#193511]">{t("publicOrder.quote.pendingPrice")}</p><p className="mt-1 text-sm text-[#42574a]">{t("publicOrder.quote.pendingHint")}</p></div>:<dl className="mt-4 space-y-2 border-t border-[#193511]/10 pt-4 text-sm font-bold">
            <div className="flex justify-between gap-3"><dt>{t("publicOrder.tracking.deposit")}</dt><dd>{formatCurrency(tracking.depositAmount)}</dd></div>
            <div className="flex justify-between gap-3"><dt>{t("publicOrder.tracking.remaining")}</dt><dd>{formatCurrency(tracking.remaining)}</dd></div>
            <div className="flex justify-between gap-3 border-t border-[#193511]/10 pt-3 text-lg text-[#193511]"><dt>{t("publicOrder.tracking.total")}</dt><dd className="font-black">{formatCurrency(tracking.total)}</dd></div>
          </dl>}
        </section>

        <div className="flex flex-col gap-2 sm:flex-row">
          {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer noopener" className={button + " flex-1 bg-[#147a45] text-white hover:bg-[#0e683a]"}><MessageCircle className="size-5" aria-hidden /> {t("publicOrder.tracking.whatsapp")}</a>}
          {tracking.storeSlug && <Link href={"/pedido/" + encodeURIComponent(tracking.storeSlug)} className={button + " flex-1 border border-[#193511]/20 bg-white text-[#193511] hover:bg-[#f4f6f3]"}>{t("publicOrder.tracking.backToStore")}</Link>}
        </div>
      </div>
    </main>
  );
}
