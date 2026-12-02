import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createBusinessMcpServer,
  type McpToolRequest,
} from "../src/server.ts";

describe("BusinessMcpServer tools", () => {
  it("handles order creation, retrieval, listing, and status updates with tenant isolation", async () => {
    const server = createBusinessMcpServer();

    const created = await server.handleToolCall({
      tool: "orders.create",
      tenantId: "store-one",
      payload: {
        id: "ord-901",
        customerName: "Zainab Ali",
        totalAmount: 250,
        currency: "pkr",
      },
    });
    assert.equal(created.ok, true);

    const fetchedByOwner = await server.handleToolCall({
      tool: "orders.get",
      tenantId: "store-one",
      payload: { orderId: "ord-901" },
    });
    assert.equal(fetchedByOwner.ok, true);
    assert.equal((fetchedByOwner.data as { id: string }).id, "ord-901");

    const fetchedByOtherTenant = await server.handleToolCall({
      tool: "orders.get",
      tenantId: "store-two",
      payload: { orderId: "ord-901" },
    });
    assert.equal(fetchedByOtherTenant.ok, true);
    assert.equal(fetchedByOtherTenant.data, null);

    const listed = await server.handleToolCall({
      tool: "orders.list",
      tenantId: "store-one",
    });
    assert.equal(listed.ok, true);
    assert.equal(Array.isArray(listed.data) && listed.data.length, 1);

    const updated = await server.handleToolCall({
      tool: "orders.updateStatus",
      tenantId: "store-one",
      payload: { orderId: "ord-901", status: "fulfilled" },
    });
    assert.equal(updated.ok, true);
    assert.equal((updated.data as { status: string }).status, "fulfilled");
  });

  it("rejects invalid tenant IDs, invalid statuses, and unknown tools cleanly", async () => {
    const server = createBusinessMcpServer();

    const badTenant = await server.handleToolCall({
      tool: "orders.list",
      tenantId: "",
    });
    assert.equal(badTenant.ok, false);
    assert.equal(badTenant.error?.code, "TENANT_EMPTY");

    await server.handleToolCall({
      tool: "orders.create",
      tenantId: "store-one",
      payload: {
        id: "ord-902",
        customerName: "Bilal Ahmed",
        totalAmount: 120,
        currency: "usd",
      },
    });

    const invalidStatus = await server.handleToolCall({
      tool: "orders.updateStatus",
      tenantId: "store-one",
      payload: { orderId: "ord-902", status: "invalid-status" },
    });
    assert.equal(invalidStatus.ok, false);

    const unknownTool = await server.handleToolCall({
      tool: "orders.deleteAll" as McpToolRequest["tool"],
      tenantId: "store-one",
    });
    assert.equal(unknownTool.ok, false);
    assert.equal(unknownTool.error?.code, "UNKNOWN_TOOL");
  });
});
