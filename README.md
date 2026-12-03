# zia-khan-business-mcp-2

A **Business Model Context Protocol (MCP) Server** built in TypeScript for multi-tenant commerce order operations, featuring strict tenant isolation, order lifecycle validation, audit logging, and idempotency protection.

## Overview

Modern commerce platforms and AI agents need safe, predictable, and auditable ways to read and update order state without cross-tenant data leaks or duplicate side effects. `zia-khan-business-mcp-2` provides a structured MCP server layer (`BusinessMcpServer`) that validates every request context, enforces order status rules, records audit events, and safely replays duplicate requests when an `idempotencyKey` is supplied.

## Key Features

- **Strict Multi-Tenant Isolation:** Validates tenant context on every request through `tenantGuard` so operations stay isolated per tenant.
- **Order Lifecycle Management:** Handles order creation, lookup, listing, and status updates through a unified tool dispatcher (`handleToolCall`).
- **Order Status Validation:** Enforces an explicit allowlist of valid order statuses (`pending`, `confirmed`, `processing`, `shipped`, `delivered`, `fulfilled`, `cancelled`, `refunded`) and rejects invalid or missing statuses with structured error responses.
- **Idempotency & Audit Guard:** Prevents duplicate state mutations for repeated `idempotencyKey` values while recording audit entries (`ALLOWED`, `BLOCKED`, `REPLAYED`).
- **Native Test Suite & CI:** Verified using Node's native test runner (`node --experimental-strip-types --test`) and automated GitHub Actions workflows.

## Project Structure & Architecture

- `src/server.ts` — Core `BusinessMcpServer` implementation, status parser (`parseOrderStatus`), tool routing, error handling, and response formatting.
- `src/middleware/tenantGuard.ts` — Tenant context creation, validation, and tenant-scoped errors (`TenantError`).
- `src/middleware/ordersRepo.ts` — Order repository logic for creating, retrieving, listing, and updating tenant orders.
- `src/middleware/src/middleware/auditAndIdempotency.ts` — Idempotency caching, conflict handling (`IdempotencyConflictError`), and audit logging.
- `tests/` — Automated unit and integration test suites covering tool behavior and edge cases.
- `.github/workflows/` — Continuous integration workflows (`CI Pass Check` and `Run Business MCP Tests`).

## Available MCP Tools

| Tool Name | Purpose | Key Payload / Behavior |
| :--- | :--- | :--- |
| `orders.create` | Creates a new order under a tenant | Accepts order details and optional `status` + `idempotencyKey` |
| `orders.get` | Retrieves a single order by ID | Scoped to `tenantId` and `payload.orderId` |
| `orders.list` | Lists orders for a tenant | Returns orders belonging to `tenantId` |
| `orders.updateStatus` | Updates an existing order's status | Requires a valid order status and updates state |

## Getting Started & Running Tests

Install dependencies and run the test suite:

```bash
npm install
npm test
## Author & Attribution
Developer: (Sabiha Noureen) — Software & AI Tool Builder
Repository: zia-khan-business-mcp-2 (main branch)
