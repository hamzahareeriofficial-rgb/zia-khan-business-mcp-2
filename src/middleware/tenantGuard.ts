export interface TenantContext {
  tenantId: string;
}

export class TenantError extends Error {
  public readonly code: string;

  constructor(message: string, code = "TENANT_INVALID") {
    super(message);
    this.name = "TenantError";
    this.code = code;
  }
}

export function normalizeTenantId(rawTenantId: unknown): string {
  if (typeof rawTenantId !== "string") {
    throw new TenantError("Tenant ID must be a string.", "TENANT_MISSING");
  }

  const normalized = rawTenantId.trim();
  if (normalized.length === 0) {
    throw new TenantError("Tenant ID cannot be empty.", "TENANT_EMPTY");
  }

  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(normalized)) {
    throw new TenantError(
      "Tenant ID contains invalid characters or length.",
      "TENANT_FORMAT_INVALID"
    );
  }

  return normalized;
}

export function createTenantContext(rawTenantId: unknown): TenantContext {
  return {
    tenantId: normalizeTenantId(rawTenantId),
  };
}

export function assertTenantMatch(
  expectedTenantId: string,
  actualTenantId: unknown
): void {
  const normalizedExpected = normalizeTenantId(expectedTenantId);
  const normalizedActual = normalizeTenantId(actualTenantId);

  if (normalizedExpected !== normalizedActual) {
    throw new TenantError(
      `Tenant mismatch: expected "${normalizedExpected}", got "${normalizedActual}".`,
      "TENANT_MISMATCH"
    );
  }
}
