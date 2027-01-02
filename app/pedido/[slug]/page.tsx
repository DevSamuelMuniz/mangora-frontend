import type { Metadata } from "next";
import Link from "next/link";

import PublicOrderPage from "@/components/public-order/PublicOrderPage";
import { getTranslator } from "@/i18n/server";
import { normalizePublicStore } from "@/lib/public-order";
import { absoluteUrl } from "@/lib/seo";

const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "https://api.mangora.com.br/api";

async function loadStore(slug: string) {
  try {
    const response = await fetch(
      `${API_URL}/public/stores/${encodeURIComponent(slug)}`,
      { cache: "no-store" },
    );
    if (!response.ok) return null;
    return normalizePublicStore(await response.json());
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadStore(slug);
  if (!data) {
    return { title: "Loja não encontrada | Mangora", robots: { index: false, follow: false } };
  }
  const title = `Peça online — ${data.store.name} | Mangora`;
  const description =
    data.config.welcomeMessage ||
    `Monte seu pedido na ${data.store.name} pelo link, sem login. A loja confirma com você.`;
  const url = absoluteUrl(`/pedido/${encodeURIComponent(slug)}`);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: {} },
    openGraph: { title, description, url, type: "website" },
    twitter: { card: "summary", title, description },
  };
}

export default async function PublicOrderRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await loadStore(slug);
  if (!data) {
    const { t } = await getTranslator();
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FBF2E4] px-4 font-[family-name:var(--font-manrope)] text-[#161916]">
        <section className="max-w-md py-16 text-center">
          <p aria-hidden className="text-6xl">🥭</p>
          <h1 className="mt-4 font-[family-name:var(--font-bricolage)] text-3xl font-extrabold text-[#193511]">
            {t("publicOrder.notFound.title")}
          </h1>
          <p className="mt-3 leading-7 text-[#161916]/65">{t("publicOrder.notFound.body")}</p>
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
  return <PublicOrderPage data={data} />;
}
