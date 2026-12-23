import { describe, expect, it } from "vitest";
import { isSensitivePath, requiresOnlineOperationAuthorization } from "./security-policy";
const scope={userId:"test-user",companyId:"test-company"};
import { enqueueMutation, cacheWrite, cacheRead } from "./engine";

describe("offline security", () => {
  it.each(["/auth/login", "/auth/register", "/auth/change-password", "/employees", "/system-admin/users", "/companies/current"])("never queues secrets for %s", async path => {
    expect(isSensitivePath(path)).toBe(true);
    await expect(enqueueMutation("POST", path, "secret")).rejects.toThrow();
    await cacheWrite(path, { password: "secret" },scope);
    expect(await cacheRead(path,scope)).toBeUndefined();
  });
  it("does not classify ordinary product operations as credentials", () => { expect(isSensitivePath("/products")).toBe(false); });
  it.each(["/products", "/products/id", "/stock/movements", "/inventory/counts", "/batches", "/data-transfer/products/import", "/purchases/id/receive"])("requires online authorization without preventing cached reads for %s", async path => {
    expect(requiresOnlineOperationAuthorization(path)).toBe(true);
    await expect(enqueueMutation("POST", path, "{}",scope)).rejects.toThrow("conexão");
    await cacheWrite(path, { name: "Produto" },scope);
    expect(await cacheRead(path,scope)).toEqual({ name: "Produto" });
  });
  it.each(["/orders/id/status", "/scheduled-orders/id/status"])("never queues live status transitions for %s", async path => {
    expect(isSensitivePath(path)).toBe(true);
    await expect(enqueueMutation("PATCH", path, '{"status":"READY"}')).rejects.toThrow();
    expect(isSensitivePath("/orders")).toBe(false);
    expect(isSensitivePath("/scheduled-orders")).toBe(false);
  });
  it("keeps normal sales and orders in their existing workflow", () => {
    expect(requiresOnlineOperationAuthorization("/sales")).toBe(false);
    expect(requiresOnlineOperationAuthorization("/orders")).toBe(false);
  });
});
