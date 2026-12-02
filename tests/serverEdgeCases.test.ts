import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createBusinessMcpServer,
  type McpToolRequest,
} from "../src/server.ts";

describe("BusinessMcpServer edge cases", () => {
  it("rejects empty tenant IDs and unknown tools cleanly", async () => {
    const server = createBusinessMcpServer();

    const badTenant = await server.handleToolCall({
      tool: "orders.list",
      tenantId: "",
    });
    assert.equal(badTenant.ok, false);
    assert.equal(badTenant.error?.code, "TENANT_EMPTY");

    const unknownTool = await server.handleToolCall({
      tool: "orders.deleteAll" as McpToolRequest["tool"],
      tenantId: "store-one",
    });
    assert.equal(unknownTool.ok, false);
    assert.equal(unknownTool.error?.code, "UNKNOWN_TOOL");
  });
});
