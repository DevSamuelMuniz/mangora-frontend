"use client";

import Link from "next/link";
import { Check, MessageCircle, PackageSearch } from "lucide-react";

import BrandLogo from "@/components/brand/BrandLogo";
import { useFormatters, useT } from "@/i18n/provider";
import { whatsappUrl } from "@/lib/scheduled-orders";
import type { PublicOrderTracking as Tracking } from "@/types/public-order";

const FLOW = ["QUOTE", "CONFIRMED", "IN_PRODUCTION", "READY", "DELIVERED"] as const;
const displayFont = "font-[family-name:var(--font-bricolage)]";

/** Acompanhamento público do pedido pelo código, sem login. */
export default function PublicOrderTracking({ tracking }: { tracking: Tracking | null }) {
  const t = useT();
  const { formatCurrency, formatDateTime } = useFormatters();

  if (!tracking) {
    return (
      <main className="min-h-screen bg-[#FBF2E4] font-[family-name:var(--font-manrope)] text-[#161916]">
        <section className="mx-auto max-w-xl px-4 py-16 text-center">
          <PackageSearch className="mx-auto size-14 text-[#F89E09]" />
          <h1 className={`mt-4 text-3xl font-extrabold text-[#193511] ${displayFont}`}>
            {t("publicOrder.tracking.notFoundTitle")}
          </h1>
          <p className="mt-3 leading-7 text-[#161916]/65">
            {t("publicOrder.tracking.notFoundBody")}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex h-12 items-center rounded-2xl bg-[#193511] px-5 font-extrabold text-white"
          >
            {t("publicOrder.notFound.home")}
          </Link>
        </section>
      </main>
    );
  }

  const cancelled = tracking.status === "CANCELLED";
  const currentIndex = FLOW.indexOf(tracking.status as (typeof FLOW)[number]);
  const whatsapp =
    tracking.whatsappUrl ??
    whatsappUrl(
      tracking.whatsapp,
      `Olá${tracking.storeName ? `, ${tracking.storeName}` : ""}! Quero saber do meu pedido ${tracking.code}.`,
    );

  return (
    <main className="min-h-screen bg-[#FBF2E4] font-[family-name:var(--font-manrope)] text-[#161916]">
      <header className="bg-[#193511] text-[#FBF2E4]">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#F89E09]">
              {t("publicOrder.tracking.title")}
            </p>
            <h1 className={`mt-1 text-2xl font-extrabold ${displayFont}`}>
              {t("publicOrder.tracking.code", { code: tracking.code })}
            </h1>
            {tracking.storeName && (
              <p className="mt-0.5 text-sm font-semibold text-[#FBF2E4]/75">
                {tracking.storeName}
              </p>
            )}
          </div>
          <span className="rounded-xl bg-white px-2 py-1">
            <BrandLogo className="h-6" priority />
          </span>
        </div>
      </header>

      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <p
          role="status"
          className={`inline-block rounded-full px-4 py-2 text-sm font-black ${
            cancelled ? "bg-red-100 text-red-800" : "bg-[#F89E09] text-[#193511]"
          }`}
        >
          {t(`publicOrder.tracking.status.${tracking.status}`)}
        </p>
        <p className="mt-2 text-sm font-semibold text-[#161916]/55">
          {t("publicOrder.tracking.hint")}
        </p>

        {!cancelled && (
          <ol className="mt-6 space-y-0" aria-label={t("publicOrder.tracking.title")}>
            {FLOW.map((status, index) => {
              const done = currentIndex >= index;
              return (
                <li key={status} className="relative flex gap-3 pb-6 last:pb-0">
                  {index < FLOW.length - 1 && (
                    <span
                      aria-hidden
                      className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${
                        currentIndex > index ? "bg-emerald-500" : "bg-[#193511]/12"
                      }`}
                    />
                  )}
                  <span
                    className={`z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                      done ? "bg-emerald-600 text-white" : "bg-white text-[#161916]/40 ring-1 ring-[#193511]/12"
                    }`}
                  >
                    {done ? <Check className="size-4" /> : index + 1}
                  </span>
                  <span
                    className={`pt-1 font-extrabold ${
                      index === currentIndex ? "text-[#193511]" : "text-[#161916]/50"
                    }`}
                    aria-current={index === currentIndex ? "step" : undefined}
                  >
                    {t(`publicOrder.tracking.status.${status}`)}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-6 rounded-3xl bg-white p-5 shadow-sm">
          {tracking.scheduledFor && (
            <p className="text-sm font-bold text-[#161916]/70">
              {t("publicOrder.tracking.when")}:{" "}
              {formatDateTime(new Date(tracking.scheduledFor))}
            </p>
          )}
          {tracking.items.length > 0 && (
            <>
              <h2 className="mt-4 text-xs font-black uppercase tracking-[0.14em] text-[#849A55]">
                {t("publicOrder.tracking.items")}
              </h2>
              <ul className="mt-2 divide-y divide-[#193511]/8">
                {tracking.items.map((item, index) => (
                  <li key={`${item.name}-${index}`} className="flex justify-between gap-3 py-2.5 text-sm font-bold">
                    <span>
                      {item.quantity}× {item.name}
                      {item.notes && (
                        <span className="block text-xs font-semibold text-amber-700">
                          {item.notes}
                        </span>
                      )}
                    </span>
                    {item.unitPrice != null && (
                      <span className="font-black text-[#193511]">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <dl className="mt-4 space-y-2 border-t border-[#193511]/10 pt-4 text-sm font-bold">
            <div className="flex justify-between text-base">
              <dt>{t("publicOrder.tracking.total")}</dt>
              <dd className="font-black text-[#193511]">{formatCurrency(tracking.total)}</dd>
            </div>
            <div className="flex justify-between text-[#849A55]">
              <dt>{t("publicOrder.tracking.deposit")}</dt>
              <dd className="font-black">{formatCurrency(tracking.depositAmount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>{t("publicOrder.tracking.remaining")}</dt>
              <dd className="font-black text-[#193511]">{formatCurrency(tracking.remaining)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 font-extrabold text-white"
            >
              <MessageCircle className="size-5" /> {t("publicOrder.tracking.whatsapp")}
            </a>
          )}
          {tracking.storeSlug && (
            <Link
              href={`/pedido/${encodeURIComponent(tracking.storeSlug)}`}
              className="flex h-12 flex-1 items-center justify-center rounded-2xl border-2 border-[#193511]/15 bg-white font-extrabold text-[#193511]"
            >
              {t("publicOrder.tracking.backToStore")}
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
