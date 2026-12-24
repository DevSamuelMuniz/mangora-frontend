import { redirect } from "next/navigation";

/**
 * Rota antiga da vitrine. O link público atual é /pedido/<slug>; quem tem o
 * link antigo compartilhado cai na vitrine nova em vez de numa tela órfã.
 */
export default async function LegacyPublicStorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/pedido/${encodeURIComponent(slug)}`);
}
