import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiRequest } from "@/lib/api/client";
import {
  PRODUCT_IMAGE_MAX_BYTES,
  uploadProductImage,
  validateProductImageFile,
} from "./product-image";

vi.mock("@/lib/api/client", () => ({
  apiRequest: vi.fn(),
}));

const apiRequestMock = vi.mocked(apiRequest);

function fakeFile(type: string, size: number): File {
  return new File([new Uint8Array(size)], "foto.jpg", { type });
}

describe("validateProductImageFile", () => {
  it.each(["image/jpeg", "image/png", "image/webp", "image/gif"])(
    "aceita %s até 2 MB",
    (type) => {
      expect(validateProductImageFile(fakeFile(type, 1024))).toBeNull();
      expect(
        validateProductImageFile(fakeFile(type, PRODUCT_IMAGE_MAX_BYTES)),
      ).toBeNull();
    },
  );

  it("rejeita tipo não suportado", () => {
    expect(validateProductImageFile(fakeFile("image/svg+xml", 1024))).toBe("type");
    expect(validateProductImageFile(fakeFile("application/pdf", 1024))).toBe("type");
    expect(validateProductImageFile(fakeFile("", 1024))).toBe("type");
  });

  it("rejeita arquivo acima de 2 MB", () => {
    expect(
      validateProductImageFile(fakeFile("image/png", PRODUCT_IMAGE_MAX_BYTES + 1)),
    ).toBe("size");
  });
});

describe("uploadProductImage", () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
  });

  it("envia multipart no campo file para POST /products/image e retorna a url", async () => {
    apiRequestMock.mockResolvedValue({ url: "https://cdn.exemplo.com/foto.jpg" });
    const file = fakeFile("image/jpeg", 2048);

    await expect(uploadProductImage(file)).resolves.toBe(
      "https://cdn.exemplo.com/foto.jpg",
    );

    expect(apiRequestMock).toHaveBeenCalledTimes(1);
    const [path, init] = apiRequestMock.mock.calls[0];
    expect(path).toBe("/products/image");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get("file")).toBe(file);
  });

  it("aceita imageUrl como campo de resposta alternativo", async () => {
    apiRequestMock.mockResolvedValue({ imageUrl: "https://cdn.exemplo.com/a.png" });
    await expect(uploadProductImage(fakeFile("image/png", 10))).resolves.toBe(
      "https://cdn.exemplo.com/a.png",
    );
  });

  it("falha quando o servidor não retorna URL", async () => {
    apiRequestMock.mockResolvedValue({});
    await expect(uploadProductImage(fakeFile("image/png", 10))).rejects.toThrow(
      "URL da imagem",
    );
  });

  it("propaga erro da API", async () => {
    apiRequestMock.mockRejectedValue(new Error("Arquivo muito grande."));
    await expect(uploadProductImage(fakeFile("image/png", 10))).rejects.toThrow(
      "Arquivo muito grande.",
    );
  });
});
