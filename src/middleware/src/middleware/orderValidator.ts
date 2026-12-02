export type ValidatedOrderStatus =
  | "pending"
  | "confirmed"
  | "paid"
  | "shipped"
  | "delivered"
  | "cancelled";

export class OrderValidationError extends Error {
  public readonly code: string;

  constructor(message: string, code = "ORDER_VALIDATION_ERROR") {
    super(message);
    this.name = "OrderValidationError";
    this.code = code;
  }
}

const ALLOWED_STATUSES = new Set<ValidatedOrderStatus>([
  "pending",
  "confirmed",
  "paid",
  "shipped",
  "delivered",
  "cancelled",
]);

const VALID_TRANSITIONS: Record<ValidatedOrderStatus, ValidatedOrderStatus[]> = {
  pending: ["confirmed", "paid", "cancelled"],
  confirmed: ["paid", "shipped", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function validateOrderStatus(rawStatus: unknown): ValidatedOrderStatus {
  if (typeof rawStatus !== "string") {
    throw new OrderValidationError("Order status must be a string.", "INVALID_STATUS_TYPE");
  }

  const normalized = rawStatus.trim().toLowerCase() as ValidatedOrderStatus;
  if (!ALLOWED_STATUSES.has(normalized)) {
    throw new OrderValidationError(
      `Unsupported order status: "${rawStatus}".`,
      "UNSUPPORTED_ORDER_STATUS"
    );
  }

  return normalized;
}

export function assertValidStatusTransition(
  currentStatus: ValidatedOrderStatus,
  nextStatus: ValidatedOrderStatus
): void {
  if (currentStatus === nextStatus) {
    return;
  }

  const allowedNext = VALID_TRANSITIONS[currentStatus] ?? [];
  if (!allowedNext.includes(nextStatus)) {
    throw new OrderValidationError(
      `Cannot transition order from "${currentStatus}" to "${nextStatus}".`,
      "INVALID_STATUS_TRANSITION"
    );
  }
}

export function validateOrderAmount(rawAmount: unknown): number {
  const amount = typeof rawAmount === "number" ? rawAmount : Number(rawAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new OrderValidationError(
      "Order totalAmount must be a positive number.",
      "INVALID_ORDER_AMOUNT"
    );
  }
  return Math.round(amount * 100) / 100;
}

export function validateCurrencyCode(rawCurrency: unknown): string {
  if (typeof rawCurrency !== "string") {
    throw new OrderValidationError("Currency code is required.", "INVALID_CURRENCY");
  }
  const code = rawCurrency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new OrderValidationError(
      "Currency must be a 3-letter ISO code (e.g., USD, PKR).",
      "INVALID_CURRENCY_FORMAT"
    );
  }
  return code;
}
