import { apiRequest } from "@/lib/api/client";

/**
 * Upload da foto do produto.
 *
 * Contrato assumido com o backend (endpoint em implementação em paralelo;
 * se a rota/campo mudarem, ajuste só este arquivo):
 * - POST /products/image (autenticado, via proxy /api/backend)
 * - multipart/form-data com o arquivo no campo "file"
 * - resposta JSON com a URL pública da imagem: { "url": "https://..." }
 *   (também aceitamos "imageUrl" por tolerância)
 * - formatos aceitos: JPEG, PNG, WebP e GIF, até 2 MB
 */

export const PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

export const PRODUCT_IMAGE_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const PRODUCT_IMAGE_ACCEPT = PRODUCT_IMAGE_ACCEPTED_TYPES.join(",");

export type ProductImageValidationError = "type" | "size";

/** Valida tipo e tamanho antes de enviar; retorna o motivo ou null se ok. */
export function validateProductImageFile(
  file: Pick<File, "type" | "size">,
): ProductImageValidationError | null {
  if (!(PRODUCT_IMAGE_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return "type";
  }
  if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
    return "size";
  }
  return null;
}

/** Envia a foto e retorna a URL pública para gravar em product.imageUrl. */
export async function uploadProductImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiRequest<{ url?: unknown; imageUrl?: unknown }>(
    "/products/image",
    { method: "POST", body: formData },
  );

  const url =
    typeof response?.url === "string" && response.url.trim()
      ? response.url.trim()
      : typeof response?.imageUrl === "string" && response.imageUrl.trim()
        ? response.imageUrl.trim()
        : "";
  if (!url) {
    throw new Error("O servidor não retornou a URL da imagem enviada.");
  }
  return url;
}
