#!/usr/bin/env node
/**
 * Materializa o vídeo de onboarding da landing em public/videos/.
 *
 * O binário (MP4 + poster JPG) é versionado como base64 em assets/marketing/
 * porque o fluxo de escrita do repositório só aceita arquivos de texto UTF-8;
 * o MP4 vai fatiado em partes (onboarding-v4/*.part-*) pelo limite de tamanho
 * de cada escrita, e este script junta as partes na ordem antes de decodificar.
 * Este script roda antes do `next build`/`next dev` (ver package.json) e gera
 * os arquivos estáticos que a Vercel serve pela CDN, com suporte a range
 * requests nativo — o vídeo continua hospedado no próprio frontend.
 *
 * Idempotente: se o arquivo gerado já tem o tamanho esperado, não reescreve.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const videoPartsDir = join(root, "assets/marketing/onboarding-v4");
const videoParts = readdirSync(videoPartsDir)
  .filter((name) => name.startsWith("mangora-onboarding-v4.mp4.base64.part-"))
  .sort()
  .map((name) => join(videoPartsDir, name));
if (videoParts.length === 0) throw new Error(`Nenhuma parte do vídeo encontrada em ${videoPartsDir}.`);

const assets = [
  {
    sources: videoParts,
    target: join(root, "public/videos/mangora-onboarding-v4.mp4"),
  },
  {
    sources: [join(root, "assets/marketing/mangora-onboarding-v4-poster.jpg.base64")],
    target: join(root, "public/videos/mangora-onboarding-v4-poster.jpg"),
  },
];

for (const { sources, target } of assets) {
  const source = sources.join(", ");
  const base64 = sources.map((file) => readFileSync(file, "utf8")).join("").replace(/\s+/g, "");
  const expectedBytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
  if (existsSync(target) && statSync(target).size === expectedBytes) continue;
  mkdirSync(dirname(target), { recursive: true });
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length !== expectedBytes) {
    throw new Error(`Asset corrompido: ${source} decodificou ${buffer.length} bytes, esperado ${expectedBytes}.`);
  }
  writeFileSync(target, buffer);
  console.log(`[onboarding-video] ${target.replace(`${root}/`, "")} (${buffer.length} bytes)`);
}
