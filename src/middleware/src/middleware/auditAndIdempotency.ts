export interface AuditLogEntry {
  timestamp: string;
  tenantId: string;
  tool: string;
  orderId?: string;
  idempotencyKey?: string;
  status: "ALLOWED" | "BLOCKED" | "REPLAYED";
  detail: string;
}

export class IdempotencyConflictError extends Error {
  public readonly code = "IDEMPOTENCY_CONFLICT";

  constructor(message: string) {
    super(message);
    this.name = "IdempotencyConflictError";
  }
}

export class AuditAndIdempotencyGuard {
  private readonly logs: AuditLogEntry[] = [];
  private readonly seenKeys = new Map<string, unknown>();

  public recordAudit(entry: Omit<AuditLogEntry, "timestamp">): AuditLogEntry {
    const fullEntry: AuditLogEntry = {
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.logs.push(fullEntry);
    return fullEntry;
  }

  public getCachedResult<T>(tenantId: string, key: string | undefined): T | undefined {
    if (!key || !key.trim()) {
      return undefined;
    }
    const compositeKey = `${tenantId}::${key.trim()}`;
    return this.seenKeys.get(compositeKey) as T | undefined;
  }

  public saveResult<T>(tenantId: string, key: string | undefined, result: T): T {
    if (key && key.trim()) {
      const compositeKey = `${tenantId}::${key.trim()}`;
      this.seenKeys.set(compositeKey, result);
    }
    return result;
  }

  public getLogs(tenantId?: string): AuditLogEntry[] {
    if (!tenantId) {
      return [...this.logs];
    }
    return this.logs.filter((item) => item.tenantId === tenantId);
  }
}
