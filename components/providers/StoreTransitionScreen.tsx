"use client";

import BrandLogo from "@/components/brand/BrandLogo";
import MascotPose from "@/components/brand/MascotPose";
import { useT } from "@/i18n/provider";

/** The transition is indeterminate; never delay the actual store switch for animation. */
export default function StoreTransitionScreen({ tradeName }: { tradeName?: string | null }) {
  const t = useT();
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex min-h-dvh w-full flex-col items-center justify-center overflow-x-hidden bg-[#fff8ea] px-6 py-8 text-center text-[#193c2d]"
    >
      <BrandLogo priority className="h-10 sm:h-12" sizes="180px" />
      <div className="relative my-5 grid size-36 shrink-0 place-items-center sm:my-7 sm:size-48">
        <div aria-hidden="true" className="absolute inset-2 rounded-full bg-[#f59e0b]/15" />
        <MascotPose pose="guide" label="" priority sizes="(max-width: 639px) 144px, 192px"
          className="z-10 w-36 motion-safe:animate-[store-mascot_2s_ease-in-out_infinite] sm:w-48" />
      </div>
      <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#94601b]">
        {t("units.transition.switching")}
      </p>
      <h1 className="mt-2 w-full max-w-xl break-words text-2xl font-black leading-tight sm:text-4xl" style={{ fontFamily: "var(--font-bricolage), sans-serif" }}>
        {tradeName
          ? t("units.transition.entering", { name: tradeName })
          : t("units.transition.loading")}
      </h1>
      <div aria-hidden="true" className="relative mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-[#193c2d]/10">
        <div className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-[#f59e0b] motion-safe:animate-[store-progress_1.4s_ease-in-out_infinite]" />
      </div>
      <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#486356]">{t("units.transition.preparing")}</p>
    </div>
  );
}
