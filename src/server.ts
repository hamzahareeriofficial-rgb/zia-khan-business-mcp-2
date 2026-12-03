import {
  createTenantContext,
  type TenantContext,
  TenantError,
} from "./middleware/tenantGuard.ts";
import {
  type CreateOrderInput,
  OrdersRepo,
  type OrderRecord,
  type OrderStatus,
} from "./middleware/ordersRepo.ts";
import {
  AuditAndIdempotencyGuard,
  IdempotencyConflictError,
} from "./middleware/src/middleware/auditAndIdempotency.ts";

const ALLOWED_ORDER_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered","fulfilled",
  "cancelled",
  "refunded",
]);

function parseOrderStatus(rawStatus: unknown, required: boolean): OrderStatus | undefined {
  if (rawStatus === undefined || rawStatus === null || rawStatus === "") {
    if (required) {
      throw new Error("Order status is required.");
    }
    return undefined;
  }
  if (typeof rawStatus !== "string" || !ALLOWED_ORDER_STATUSES.has(rawStatus)) {
    throw new Error(`Invalid order status: ${String(rawStatus)}`);
  }
  return rawStatus as OrderStatus;
}

export interface McpToolRequest {
  tool:
    | "orders.create"
    | "orders.get"
    | "orders.list"
    | "orders.updateStatus";
  tenantId: unknown;
  payload?: Record<string, unknown>;
}

export interface McpToolResponse<T = unknown> {
  ok: boolean;
  tenant?: TenantContext;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export class BusinessMcpServer {
  public readonly name = "zia-khan-business-mcp-2";
  public readonly version = "1.0.0";
  private readonly ordersRepo: OrdersRepo;
  public readonly auditGuard: AuditAndIdempotencyGuard;

  constructor(
    ordersRepo: OrdersRepo = new OrdersRepo(),
    auditGuard: AuditAndIdempotencyGuard = new AuditAndIdempotencyGuard()
  ) {
    this.ordersRepo = ordersRepo;
    this.auditGuard = auditGuard;
  }

  public async handleToolCall(
    request: McpToolRequest
  ): Promise<McpToolResponse> {
    const payload = request.payload ?? {};
    const idempotencyKey =
      typeof payload.idempotencyKey === "string"
        ? payload.idempotencyKey
        : undefined;

    let tenant: TenantContext | undefined;

    try {
      tenant = createTenantContext(request.tenantId);

      const cached = this.auditGuard.getCachedResult<McpToolResponse>(
        tenant.tenantId,
        idempotencyKey
      );
      if (cached) {
        this.auditGuard.recordAudit({
          tenantId: tenant.tenantId,
          tool: request.tool,
          orderId:
            typeof payload.orderId === "string" ? payload.orderId : undefined,
          idempotencyKey,
          status: "REPLAYED",
          detail: "Returned cached response for duplicate idempotencyKey",
        });
        return cached;
      }

      let response: McpToolResponse;

      switch (request.tool) {
        case "orders.create": {
          const status = parseOrderStatus(payload.status, false);
          const input: CreateOrderInput = {
            id: String(payload.id ?? ""),
            tenantId: tenant.tenantId,
            customerName: String(payload.customerName ?? ""),
            totalAmount: Number(payload.totalAmount),
            currency:
              typeof payload.currency === "string" ? payload.currency : undefined,
            status,
          };
          const created: OrderRecord = this.ordersRepo.createOrder(input);
          response = { ok: true, tenant, data: created };
          break;
        }

        case "orders.get": {
          const orderId = String(payload.orderId ?? "");
          const order = this.ordersRepo.getOrder(tenant.tenantId, orderId);
          response = { ok: true, tenant, data: order };
          break;
        }

        case "orders.list": {
          const orders = this.ordersRepo.listOrders(tenant.tenantId);
          response = { ok: true, tenant, data: orders };
          break;
        }

        case "orders.updateStatus": {
          const orderId = String(payload.orderId ?? "");
          const status = parseOrderStatus(payload.status, true) as OrderStatus;
          const updated = this.ordersRepo.updateOrderStatus(
            tenant.tenantId,
            orderId,
            status
          );
          response = { ok: true, tenant, data: updated };
          break;
        }

        default: {
          this.auditGuard.recordAudit({
            tenantId: tenant.tenantId,
            tool: String(request.tool),
            idempotencyKey,
            status: "BLOCKED",
            detail: `Unsupported MCP tool: ${String(request.tool)}`,
          });
          return {
            ok: false,
            tenant,
            error: {
              code: "UNKNOWN_TOOL",
              message: `Unsupported MCP tool: ${String(request.tool)}`,
            },
          };
        }
      }

      this.auditGuard.saveResult(tenant.tenantId, idempotencyKey, response);
      this.auditGuard.recordAudit({
        tenantId: tenant.tenantId,
        tool: request.tool,
        orderId:
          typeof response.data === "object" &&
          response.data !== null &&
          "id" in response.data
            ? String((response.data as { id?: unknown }).id ?? "")
            : typeof payload.orderId === "string"
              ? payload.orderId
              : undefined,
        idempotencyKey,
        status: "ALLOWED",
        detail: `Executed ${request.tool} successfully`,
      });

      return response;
    } catch (err: unknown) {
      if (tenant) {
        this.auditGuard.recordAudit({
          tenantId: tenant.tenantId,
          tool: request.tool,
          orderId:
            typeof payload.orderId === "string" ? payload.orderId : undefined,
          idempotencyKey,
          status: "BLOCKED",
          detail:
            err instanceof Error ? err.message : "Request blocked by guard/error",
        });
      }

      if (err instanceof TenantError) {
        return {
          ok: false,
          error: {
            code: err.code,
            message: err.message,
          },
        };
      }

      if (err instanceof IdempotencyConflictError) {
        return {
          ok: false,
          tenant,
          error: {
            code: err.code,
            message: err.message,
          },
        };
      }

      if (err instanceof Error) {
        return {
          ok: false,
          tenant,
          error: {
            code: "BUSINESS_MCP_ERROR",
            message: err.message,
          },
        };
      }

      return {
        ok: false,
        tenant,
        error: {
          code: "UNEXPECTED_ERROR",
          message:
            "An unexpected error occurred while processing the MCP request.",
        },
      };
    }
  }
}

export function createBusinessMcpServer(): BusinessMcpServer {
  return new BusinessMcpServer();
}
