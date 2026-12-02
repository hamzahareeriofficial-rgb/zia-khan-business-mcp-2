import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertTenantMatch,
  createTenantContext,
  normalizeTenantId,
  TenantError,
} from "../src/middleware/tenantGuard.ts";
import { OrdersRepo } from "../src/middleware/ordersRepo.ts";

describe("Business MCP Middleware", () => {
  it("normalizes and validates tenant IDs safely", () => {
    assert.equal(normalizeTenantId("  tenant_01-alpha  "), "tenant_01-alpha");
    assert.deepEqual(createTenantContext("acme-shop"), { tenantId: "acme-shop" });

    assert.throws(
      () => normalizeTenantId(""),
      (err: unknown) => err instanceof TenantError && err.code === "TENANT_EMPTY"
    );

    assert.throws(
      () => normalizeTenantId("bad tenant!"),
      (err: unknown) => err instanceof TenantError && err.code === "TENANT_FORMAT_INVALID"
    );
  });

  it("enforces strict tenant isolation on orders", () => {
    assert.doesNotThrow(() => assertTenantMatch("shop-a", "shop-a"));
    assert.throws(
      () => assertTenantMatch("shop-a", "shop-b"),
      (err: unknown) => err instanceof TenantError && err.code === "TENANT_MISMATCH"
    );

    const repo = new OrdersRepo();
    const created = repo.createOrder({
      id: "ord-100",
      tenantId: "shop-a",
      customerName: "Ayesha Khan",
      totalAmount: 149.5,
      currency: "usd",
    });

    assert.equal(created.currency, "USD");
    assert.equal(created.status, "pending");
    assert.equal(repo.getOrder("shop-b", "ord-100"), null);
    assert.equal(repo.listOrders("shop-a").length, 1);

    const updated = repo.updateOrderStatus("shop-a", "ord-100", "paid");
    assert.equal(updated.status, "paid");
  });
});
