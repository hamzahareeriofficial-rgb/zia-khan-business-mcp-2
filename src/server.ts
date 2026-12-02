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

  constructor(ordersRepo: OrdersRepo = new OrdersRepo()) {
    this.ordersRepo = ordersRepo;
  }

  public async handleToolCall(request: McpToolRequest): Promise<McpToolResponse> {
    try {
      const tenant = createTenantContext(request.tenantId);
      const payload = request.payload ?? {};

      switch (request.tool) {
        case "orders.create": {
          const input: CreateOrderInput = {
            id: String(payload.id ?? ""),
            tenantId: tenant.tenantId,
            customerName: String(payload.customerName ?? ""),
            totalAmount: Number(payload.totalAmount),
            currency:
              typeof payload.currency === "string" ? payload.currency : undefined,
            status:
              typeof payload.status === "string"
                ? (payload.status as OrderStatus)
                : undefined,
          };
          const created: OrderRecord = this.ordersRepo.createOrder(input);
          return { ok: true, tenant, data: created };
        }

        case "orders.get": {
          const orderId = String(payload.orderId ?? "");
          const order = this.ordersRepo.getOrder(tenant.tenantId, orderId);
          return { ok: true, tenant, data: order };
        }

        case "orders.list": {
          const orders = this.ordersRepo.listOrders(tenant.tenantId);
          return { ok: true, tenant, data: orders };
        }

        case "orders.updateStatus": {
          const orderId = String(payload.orderId ?? "");
          const status = String(payload.status ?? "") as OrderStatus;
          const updated = this.ordersRepo.updateOrderStatus(
            tenant.tenantId,
            orderId,
            status
          );
          return { ok: true, tenant, data: updated };
        }

        default: {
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
    } catch (err: unknown) {
      if (err instanceof TenantError) {
        return {
          ok: false,
          error: {
            code: err.code,
            message: err.message,
          },
        };
      }

      if (err instanceof Error) {
        return {
          ok: false,
          error: {
            code: "BUSINESS_MCP_ERROR",
            message: err.message,
          },
        };
      }

      return {
        ok: false,
        error: {
          code: "UNEXPECTED_ERROR",
          message: "An unexpected error occurred while processing the MCP request.",
        },
      };
    }
  }
}

export function createBusinessMcpServer(): BusinessMcpServer {
  return new BusinessMcpServer();
}
