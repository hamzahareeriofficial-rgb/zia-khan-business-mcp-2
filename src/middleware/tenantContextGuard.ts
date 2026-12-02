export interface TenantContext {
  tenantId: string;
}

export class TenantGuardError extends Error {
  public readonly code: string;

  constructor(message: string, code = "TENANT_GUARD_ERROR") {
    super(message);
    this.name = "TenantGuardError";
    this.code = code;
  }
}

const TENANT_ID_PATTERN = /^[a-zA-Z0-9_-]{2,64}$/;

export function normalizeTenantId(rawTenantId: unknown): string {
  if (typeof rawTenantId !== "string") {
    throw new TenantGuardError("Tenant ID must be a string.", "TENANT_MISSING");
  }

  const normalized = rawTenantId.trim();
  if (!normalized) {
    throw new TenantGuardError("Tenant ID cannot be empty.", "TENANT_EMPTY");
  }

  if (!TENANT_ID_PATTERN.test(normalized)) {
    throw new TenantGuardError(
      "Tenant ID has invalid characters or length.",
      "TENANT_FORMAT_INVALID"
    );
  }

  return normalized;
}

export function buildTenantContext(rawTenantId: unknown): TenantContext {
  return {
    tenantId: normalizeTenantId(rawTenantId),
  };
}

export function assertSameTenant(
  expectedTenantId: unknown,
  actualTenantId: unknown
): void {
  const expected = normalizeTenantId(expectedTenantId);
  const actual = normalizeTenantId(actualTenantId);

  if (expected !== actual) {
    throw new TenantGuardError(
      `Cross-tenant access blocked: expected "${expected}", got "${actual}".`,
      "TENANT_MISMATCH"
    );
  }
}

export function guardPayloadTenant(
  context: TenantContext,
  payload: Record<string, unknown> | undefined
): void {
  const activeTenant = normalizeTenantId(context?.tenantId);
  if (payload && "tenantId" in payload && payload.tenantId !== undefined) {
    assertSameTenant(activeTenant, payload.tenantId);
  }
}
