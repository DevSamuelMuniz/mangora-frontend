"use client";

import { useEffect } from "react";
import type { LandingLayout } from "@/lib/marketing";
import { track } from "@/lib/analytics";

export default function ConversionTracking({ layout }: { layout: LandingLayout }) {
  useEffect(() => {
    function clicked(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link) return;
      const placement = link.closest("section")?.id || (link.closest("header") ? "header" : "landing");
      const params = { placement, layout, page: window.location.pathname };
      const url = new URL(link.href, window.location.origin);
      if (url.pathname === "/cadastro") {
        track("signup_cta_clicked", params);
        if (link.dataset.plan) track("plan_selected", { ...params, plan: link.dataset.plan });
      }
      if (link.dataset.landingAction === "demo_cta_clicked") track("demo_cta_clicked", params);
      if (url.hostname === "wa.me") track("whatsapp_clicked", params);
    }
    document.addEventListener("click", clicked);
    const plans = document.getElementById("planos");
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { track("plans_viewed", { page: window.location.pathname, layout }); observer?.disconnect(); }
    }, { threshold: .15 });
    if (plans) observer?.observe(plans);
    return () => { document.removeEventListener("click", clicked); observer?.disconnect(); };
  }, [layout]);
  return null;
}
