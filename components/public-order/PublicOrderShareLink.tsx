"use client";

import { MessageCircle } from "lucide-react";

import { useT } from "@/i18n/provider";

export default function PublicOrderShareLink({ url, className }: { url: string; className: string }) {
  const t = useT();
  return (
    <a href={`https://wa.me/?text=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer" className={className}>
      <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
      {t("publicOrder.owner.shareWhatsApp")}
    </a>
  );
}
