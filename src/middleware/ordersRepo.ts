import { assertTenantMatch, normalizeTenantId } from "./tenantGuard.ts";

export type OrderStatus = "pending" | "paid" | "fulfilled" | "cancelled";

export interface OrderRecord {
  id: string;
  tenantId: string;
  customerName: string;
  totalAmount: number;
  currency: string;
  status: OrderStatus;
  createdAt: string;
}

export interface CreateOrderInput {
  id: string;
  tenantId: unknown;
  customerName: string;
  totalAmount: number;
  currency?: string;
  status?: OrderStatus;
}

export class OrdersRepo {
  private readonly ordersByTenant = new Map<string, Map<string, OrderRecord>>();

  public createOrder(input: CreateOrderInput): OrderRecord {
    const tenantId = normalizeTenantId(input.tenantId);
    const id = input.id.trim();

    if (!id) {
      throw new Error("Order ID cannot be empty.");
    }

    const customerName = input.customerName.trim();
    if (!customerName) {
      throw new Error("Customer name cannot be empty.");
    }

    if (typeof input.totalAmount !== "number" || Number.isNaN(input.totalAmount) || input.totalAmount < 0) {
      throw new Error("Total amount must be a non-negative number.");
    }

    const tenantOrders = this.getOrCreateTenantMap(tenantId);
    if (tenantOrders.has(id)) {
      throw new Error(`Order "${id}" already exists for tenant "${tenantId}".`);
    }

    const record: OrderRecord = {
      id,
      tenantId,
      customerName,
      totalAmount: input.totalAmount,
      currency: (input.currency ?? "USD").trim().toUpperCase(),
      status: input.status ?? "pending",
      createdAt: new Date().toISOString(),
    };

    tenantOrders.set(id, record);
    return { ...record };
  }

  public getOrder(rawTenantId: unknown, orderId: string): OrderRecord | null {
    const tenantId = normalizeTenantId(rawTenantId);
    const tenantOrders = this.ordersByTenant.get(tenantId);
    if (!tenantOrders) {
      return null;
    }

    const found = tenantOrders.get(orderId.trim());
    if (!found) {
      return null;
    }

    assertTenantMatch(tenantId, found.tenantId);
    return { ...found };
  }

  public listOrders(rawTenantId: unknown): OrderRecord[] {
    const tenantId = normalizeTenantId(rawTenantId);
    const tenantOrders = this.ordersByTenant.get(tenantId);
    if (!tenantOrders) {
      return [];
    }

    return Array.from(tenantOrders.values()).map((order) => ({ ...order }));
  }

  public updateOrderStatus(
    rawTenantId: unknown,
    orderId: string,
    status: OrderStatus
  ): OrderRecord {
    const tenantId = normalizeTenantId(rawTenantId);
    const tenantOrders = this.ordersByTenant.get(tenantId);
    if (!tenantOrders) {
      throw new Error(`No orders found for tenant "${tenantId}".`);
    }

    const id = orderId.trim();
    const existing = tenantOrders.get(id);
    if (!existing) {
      throw new Error(`Order "${id}" not found for tenant "${tenantId}".`);
    }

    assertTenantMatch(tenantId, existing.tenantId);
    const updated: OrderRecord = {
      ...existing,
      status,
    };

    tenantOrders.set(id, updated);
    return { ...updated };
  }

  private getOrCreateTenantMap(tenantId: string): Map<string, OrderRecord> {
    let map = this.ordersByTenant.get(tenantId);
    if (!map) {
      map = new Map<string, OrderRecord>();
      this.ordersByTenant.set(tenantId, map);
    }
    return map;
  }
    }
