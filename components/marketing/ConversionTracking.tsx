"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

export default function ConversionTracking() {
  useEffect(() => {
    function clicked(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link) return;
      const placement = link.closest("section")?.id || (link.closest("header") ? "header" : "landing");
      const url = new URL(link.href, window.location.origin);
      if (url.pathname === "/cadastro") {
        track("signup_cta_clicked", { placement, page: "/" });
        if (link.dataset.plan) track("plan_selected", { plan: link.dataset.plan, placement });
      }
      if (url.hostname === "wa.me") track("whatsapp_clicked", { placement });
    }
    document.addEventListener("click", clicked);
    const plans = document.getElementById("planos");
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { track("plans_viewed", { page: "/" }); observer?.disconnect(); }
    }, { threshold: .15 });
    if (plans) observer?.observe(plans);
    return () => { document.removeEventListener("click", clicked); observer?.disconnect(); };
  }, []);
  return null;
}
