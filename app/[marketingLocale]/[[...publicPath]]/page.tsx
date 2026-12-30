import { notFound } from "next/navigation";
import { isPublicMarketingPath } from "@/lib/seo";
import { isGuidePath } from "@/lib/guides";

import Home, { generateMetadata as homeMetadata } from "@/app/page";
import About, { generateMetadata as aboutMetadata } from "@/app/sobre/page";
import Support, { generateMetadata as supportMetadata } from "@/app/suporte/page";
import Partners, { generateMetadata as partnersMetadata } from "@/app/parceiros/page";
import Security, { generateMetadata as securityMetadata } from "@/app/seguranca/page";
import Lgpd, { generateMetadata as lgpdMetadata } from "@/app/lgpd/page";
import Terms, { generateMetadata as termsMetadata } from "@/app/termos/page";
import Privacy, { generateMetadata as privacyMetadata } from "@/app/privacidade/page";

const pages = new Map([
  ["/", { Page: Home, metadata: homeMetadata }],
  ["/sobre", { Page: About, metadata: aboutMetadata }],
  ["/suporte", { Page: Support, metadata: supportMetadata }],
  ["/parceiros", { Page: Partners, metadata: partnersMetadata }],
  ["/seguranca", { Page: Security, metadata: securityMetadata }],
  ["/lgpd", { Page: Lgpd, metadata: lgpdMetadata }],
  ["/termos", { Page: Terms, metadata: termsMetadata }],
  ["/privacidade", { Page: Privacy, metadata: privacyMetadata }],
]);

type LocalizedPageProps = { params: Promise<{ marketingLocale: string; publicPath?: string[] }> };

async function resolvePage(params: LocalizedPageProps["params"]) {
  const { marketingLocale, publicPath = [] } = await params;
  const path = "/" + publicPath.join("/");
  if (!["en", "es", "pt"].includes(marketingLocale) || !isPublicMarketingPath(path) || isGuidePath(path)) notFound();
  const page = pages.get(path);
  if (!page) notFound();
  return page;
}

export async function generateMetadata({ params }: LocalizedPageProps) {
  return (await resolvePage(params)).metadata();
}

export default async function LocalizedMarketingPage({ params }: LocalizedPageProps) {
  const { Page } = await resolvePage(params);
  return <Page />;
}
