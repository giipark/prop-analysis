# Tradovate Prop Analytics Admin Implementation Plan

**Canonical documentation:** [Admin component](../components/prop-analytics-admin.md), [trading data](../domains/prop-trading-data.md), [synchronization](../domains/import-synchronization.md), [analytics metrics](../domains/analytics-metrics.md), and [testing](../cross-cutting/testing-and-acceptance.md).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a private, deployment-ready web application that imports paired Tradovate CSV exports, authoritatively synchronizes prop-account history, and presents filterable trading analytics and charts.

**Architecture:** Use a single Next.js App Router application with server-side domain modules and PostgreSQL accessed through Drizzle. Upload, parsing, validation, synchronization, analytics, and presentation remain separate modules; original files use a private storage interface with local and S3-compatible implementations.

**Tech Stack:** Node.js 20.9 or newer, npm, Next.js App Router, React, TypeScript, Tailwind CSS, PostgreSQL, Drizzle ORM/Kit, Better Auth, Zod, csv-parse, Decimal.js, date-fns/date-fns-tz, Recharts, Vitest, Testing Library, and Playwright.

## Global Constraints

- The application is analytics-only: no Tradovate credentials, API authentication, order placement, position mutation, or execution controls.
- Development and verification run on `localhost`; PostgreSQL runs in Docker Compose and the same application is production-deployable.
- Both `Performance.csv` and `Fills.csv` are required for every import.
- The only initial prop firms are APEX, 라이프업, Lucid, Tradeify, TPT, Legends Trading, and Tradeday.
- One generic Tradovate parser serves every prop firm.
- One upload may contain exactly one account; multiple detected accounts are rejected.
- Synchronization keys are `(prop_account_id, fill_id)` and `(prop_account_id, buy_fill_id, sell_fill_id)`; timestamps are never uniqueness keys.
- Confirmed source-date ranges are authoritative: insert, update, skip, reactivate, and soft-inactivate changes occur transactionally only inside the selected account/range.
- Monetary, quantity, and price values use PostgreSQL `numeric`, Decimal.js, or decimal strings; JavaScript floating-point arithmetic is forbidden for financial calculations.
- Source timestamps are stored in UTC, source `tradeDate` controls synchronization range membership, and analytics default to `Asia/Seoul` exit-date grouping.
- Original CSV files remain private and are never stored under `public/`.
- The MVP supports one administrator and disables public registration.
- Phase 2 custom chart types, widget layout editing, rolling-behavior analysis, and prop-rule progress are outside this implementation plan.
- Every implementation task follows red-green-refactor TDD and ends with a focused commit.

## Planned File Structure

```text
.
├── docker-compose.yml                 # Local app and test PostgreSQL services
├── drizzle.config.ts                  # Versioned PostgreSQL migration config
├── migrations/                        # Generated and reviewed SQL migrations
├── scripts/
│   ├── create-admin.ts                # Controlled first-admin creation
│   └── verify-reference-csv.ts        # Supplied sample acceptance verifier
├── src/
│   ├── app/
│   │   ├── (auth)/login/              # Public login page
│   │   ├── (admin)/                   # Authenticated layout and pages
│   │   │   ├── accounts/
│   │   │   ├── dashboard/
│   │   │   ├── imports/
│   │   │   └── records/
│   │   ├── api/auth/[...all]/         # Better Auth handler
│   │   ├── api/health/                # Health/readiness endpoint
│   │   ├── api/imports/               # Preview and confirmation endpoints
│   │   └── api/records/export/        # Authenticated filtered export
│   ├── components/                    # Shared shell, filters, tables, and chart adapters
│   ├── modules/
│   │   ├── analytics/                 # Filter parsing, metrics, and query DTOs
│   │   ├── auth/                      # Better Auth config and authorization guard
│   │   ├── database/                  # Drizzle connection, schemas, and repositories
│   │   ├── imports/                   # Preview, validation, sync, audit, and storage
│   │   ├── prop-accounts/             # Firm/account lifecycle operations
│   │   └── tradovate/                 # CSV parsing, normalization, and fill linkage
│   └── test/                          # Test environment and compact sanitized fixtures
├── tests/e2e/                         # Playwright browser flows
├── .env.example
├── playwright.config.ts
└── vitest.config.ts
```

---

### Task 1: Web and PostgreSQL Foundation

**Files:**
- Create: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`
- Create: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- Create: `src/app/api/health/route.ts`, `src/app/api/health/route.test.ts`
- Create: `src/modules/database/client.ts`, `src/modules/database/env.ts`
- Create: `docker-compose.yml`, `docker/init-test-db.sql`, `.env.example`, `vitest.config.ts`, `vitest.integration.config.ts`, `src/test/setup.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `getDb(): NodePgDatabase`, `GET(): Promise<Response>` for `/api/health`
- Consumes: `DATABASE_URL`, `DATABASE_TEST_URL`, `PRIVATE_UPLOAD_DIR`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`

- [ ] **Step 1: Initialize the package and install runtime/test dependencies**

Run:

```powershell
npm init -y
npm install next@latest react@latest react-dom@latest drizzle-orm@latest pg@latest zod@latest csv-parse@latest decimal.js@latest date-fns@latest date-fns-tz@latest recharts@latest better-auth@latest @better-auth/drizzle-adapter@latest nanoid@latest
npm install --save-dev typescript@latest @types/node@latest @types/react@latest @types/react-dom@latest @types/pg@latest drizzle-kit@latest vitest@latest jsdom@latest @testing-library/react@latest @testing-library/jest-dom@latest @playwright/test@latest tsx@latest eslint@latest eslint-config-next@latest tailwindcss@latest
```

Set scripts to `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `db:generate`, and `db:migrate`. Commit `package-lock.json` so resolved dependency versions are reproducible.

- [ ] **Step 2: Write the failing health-route test**

```ts
import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/database/client", () => ({
  checkDatabase: vi.fn().mockResolvedValue(true),
}));

describe("GET /api/health", () => {
  it("reports application and database readiness", async () => {
    const { GET } = await import("./route");
    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok", database: "up" });
  });
});
```

- [ ] **Step 3: Run the focused test and observe RED**

Run: `npm test -- src/app/api/health/route.test.ts`

Expected: FAIL because the route and database module do not exist.

- [ ] **Step 4: Implement environment parsing, pooled Drizzle access, health route, base page, and Docker Compose**

```ts
// src/modules/database/env.ts
import { z } from "zod";

export const serverEnv = z.object({
  DATABASE_URL: z.string().url(),
  PRIVATE_UPLOAD_DIR: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
}).parse(process.env);
```

Use PostgreSQL 17 in `docker-compose.yml`, with separate `prop_analysis` and `prop_analysis_test` databases initialized by a mounted SQL script. Expose only port `5432` locally. Add `.env*`, `data/uploads/`, `playwright-report/`, `test-results/`, and `test/fixtures/private/` to `.gitignore`; keep `.env.example` tracked.

Create `.env.local` from `.env.example`, set local-only secrets, and start PostgreSQL before verification:

```powershell
Copy-Item .env.example .env.local
docker compose up -d postgres
```

- [ ] **Step 5: Verify foundation**

Run:

```powershell
npm test -- src/app/api/health/route.test.ts
npm run typecheck
npm run lint
npm run build
```

Expected: all commands exit 0; the focused test reports 1 passed.

- [ ] **Step 6: Commit**

```powershell
git add package.json package-lock.json tsconfig.json next.config.ts eslint.config.mjs docker-compose.yml docker/init-test-db.sql .env.example .gitignore vitest.config.ts vitest.integration.config.ts src/app src/modules/database src/test
git commit -m "feat: bootstrap analytics web application"
```

---

### Task 2: Administrator Authentication and Protected Shell

**Files:**
- Create: `src/modules/auth/server.ts`, `src/modules/auth/client.ts`, `src/modules/auth/require-admin.ts`
- Create: `src/modules/auth/require-admin.test.ts`, `src/modules/auth/auth.test-support.ts`, `src/modules/database/schema/auth.ts`
- Create: `src/app/api/auth/[...all]/route.ts`, `src/app/(auth)/login/page.tsx`
- Create: `src/app/(admin)/layout.tsx`, `src/components/app-shell.tsx`, `scripts/create-admin.ts`
- Create: `proxy.ts`

**Interfaces:**
- Produces: `auth`, `authClient`, `requireAdmin(headers?: Headers): Promise<AdminSession>`
- Produces: CLI `npm run admin:create -- --email <email> --name <name>` with a masked password prompt
- Produces test support: `adminSession` and a mocked Better Auth server instance
- Consumes: Task 1 `getDb()` and environment configuration

- [ ] **Step 1: Write authorization tests**

```ts
it("rejects a missing session", async () => {
  vi.mocked(auth.api.getSession).mockResolvedValue(null);
  await expect(requireAdmin(new Headers())).rejects.toMatchObject({ status: 401 });
});

it("accepts the configured administrator", async () => {
  vi.mocked(auth.api.getSession).mockResolvedValue(adminSession);
  await expect(requireAdmin(new Headers())).resolves.toEqual(adminSession);
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/auth/require-admin.test.ts`

Expected: FAIL because `requireAdmin` is missing.

- [ ] **Step 3: Configure Better Auth and implement the guard**

```ts
export const auth = betterAuth({
  database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
  plugins: [admin()],
});
```

Generate the Better Auth Drizzle schema into `src/modules/database/schema/auth.ts` with its official CLI, then review the generated user, session, account, and verification tables:

```powershell
npx auth@latest generate
```

`requireAdmin` must validate the database-backed session and role on every server page/route. `proxy.ts` may perform an optimistic cookie redirect, but it must not replace the server guard. The create-admin script calls the server-side admin API, refuses to create a second administrator, and accepts the password only through a masked prompt without logging it or placing it in shell history.

- [ ] **Step 4: Build login and protected layout**

The login page calls `authClient.signIn.email`, returns a generic invalid-credentials message, and redirects to `/dashboard`. The authenticated layout calls `requireAdmin`, renders navigation for Dashboard, Upload, Imports, Accounts, and Records, and provides logout.

- [ ] **Step 5: Verify authentication**

Run:

```powershell
npm test -- src/modules/auth/require-admin.test.ts
npm run typecheck
npm run lint
```

Expected: all commands exit 0; both guard tests pass.

- [ ] **Step 6: Commit**

```powershell
git add -- src/modules/auth src/modules/database/schema/auth.ts src/app/api/auth 'src/app/(auth)' 'src/app/(admin)/layout.tsx' src/components/app-shell.tsx scripts/create-admin.ts proxy.ts package.json package-lock.json
git commit -m "feat: protect admin application with authentication"
```

---

### Task 3: Trading Domain Schema and Initial Migration

**Files:**
- Create: `src/modules/database/schema/prop-firms.ts`, `src/modules/database/schema/prop-accounts.ts`, `src/modules/database/schema/imports.ts`, `src/modules/database/schema/fills.ts`, `src/modules/database/schema/performance-records.ts`, `src/modules/database/schema/performance-fill-links.ts`, `src/modules/database/schema/filter-presets.ts`, `src/modules/database/schema/index.ts`
- Create: `src/modules/database/schema/schema.test.ts`
- Create: `src/modules/database/seed-prop-firms.ts`
- Create: `src/modules/database/schema/schema.test-support.ts`
- Create: `drizzle.config.ts`, `migrations/0000_initial.sql`

**Interfaces:**
- Produces: Drizzle tables and inferred types `PropAccount`, `Import`, `Fill`, `PerformanceRecord`, `PerformanceFillLink`
- Produces: `seedPropFirms(db): Promise<void>`
- Produces test support: `sampleFill`, `insertFill`, and isolated test-database cleanup
- Consumes: Task 1 database client and Task 2 auth schema

- [ ] **Step 1: Write schema contract tests**

```ts
it("seeds exactly the approved firms", async () => {
  await seedPropFirms(db);
  const rows = await db.select({ code: propFirms.code }).from(propFirms);
  expect(rows.map((row) => row.code).sort()).toEqual(
    ["APEX", "LIFEUP", "LUCID", "TRADEIFY", "TPT", "LEGENDS_TRADING", "TRADEDAY"].sort(),
  );
});

it("rejects a duplicate fill source key", async () => {
  await insertFill(db, sampleFill);
  await expect(insertFill(db, sampleFill)).rejects.toThrow();
});
```

- [ ] **Step 2: Run RED against the test database**

Run: `npm run test:integration -- src/modules/database/schema/schema.test.ts`

Expected: FAIL because tables and migrations do not exist.

- [ ] **Step 3: Define schemas and indexes**

Use UUID primary keys, `numeric(24,8)` for prices, quantities, money, and commissions, `timestamp with time zone` for instants, and `date` for source dates. Format money to two decimals only at presentation/export boundaries. Add unique constraints for prop account identity and source keys, plus indexes on active/account/source date, active/account/exit time, symbol, direction, and import lineage.

```ts
export const fills = pgTable("fills", {
  id: uuid("id").defaultRandom().primaryKey(),
  propAccountId: uuid("prop_account_id").notNull().references(() => propAccounts.id),
  fillId: text("fill_id").notNull(),
  timestampUtc: timestamp("timestamp_utc", { withTimezone: true }).notNull(),
  sourceTradeDate: date("source_trade_date").notNull(),
  quantity: numeric("quantity", { precision: 24, scale: 8 }).notNull(),
  commission: numeric("commission", { precision: 24, scale: 8 }).notNull(),
  sourceHash: text("source_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
}, (table) => [unique().on(table.propAccountId, table.fillId)]);
```

- [ ] **Step 4: Generate, inspect, and apply migration**

Run:

```powershell
npm run db:generate -- --name initial
npm run db:migrate
```

Rename the generated initial SQL to the actual generated sequence name if Drizzle chooses a different prefix; do not hand-edit migration snapshots. Inspect that all foreign keys, unique keys, and indexes described above exist.

- [ ] **Step 5: Run GREEN and full checks**

Run:

```powershell
npm run test:integration -- src/modules/database/schema/schema.test.ts
npm test
npm run typecheck
```

Expected: schema tests and the full unit suite pass.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/database/schema src/modules/database/seed-prop-firms.ts drizzle.config.ts migrations package.json package-lock.json
git commit -m "feat: add prop trading data schema"
```

---

### Task 4: Tradovate CSV Parser and Normalization

**Files:**
- Create: `src/modules/tradovate/types.ts`, `src/modules/tradovate/csv-input.ts`, `src/modules/tradovate/money.ts`, `src/modules/tradovate/timestamps.ts`, `src/modules/tradovate/parse-performance.ts`, `src/modules/tradovate/parse-fills.ts`, `src/modules/tradovate/hash-row.ts`
- Create: `src/modules/tradovate/parse-performance.test.ts`, `src/modules/tradovate/parse-fills.test.ts`, `src/modules/tradovate/money.test.ts`
- Create: `src/test/fixtures/performance-small.csv`, `src/test/fixtures/fills-small.csv`, `src/test/factories/tradovate.ts`

**Interfaces:**
- Produces: `CsvInput = { name: string; stream: () => Readable }`
- Produces: `parsePerformanceCsv(input: CsvInput): Promise<ParseResult<PerformanceSourceRow>>`
- Produces: `parseFillsCsv(input: CsvInput): Promise<ParseResult<FillSourceRow>>`
- Produces: `parseAccountingDecimal(value: string): Decimal`
- Produces: `ParsedRow<T> = { rowNumber: number; value: T; sourceHash: string }`
- Produces test factories: `makePerformanceRow`, `makeFillRow`, `makeParsedPair`, and `csvFixture`

- [ ] **Step 1: Add focused parser tests**

```ts
it.each([
  ["$435.00", "435.00"],
  ["$(160.00)", "-160.00"],
  ["1,234.50", "1234.50"],
])("parses %s as %s", (source, expected) => {
  expect(parseAccountingDecimal(source).toFixed(2)).toBe(expected);
});

it("normalizes raw Fills timestamp as UTC", async () => {
  const result = await parseFillsCsv(csvFixture("fills-small.csv"));
  expect(result.rows[0].value.timestampUtc.toISOString()).toBe("2026-08-01T00:04:46.000Z");
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/tradovate`

Expected: FAIL because parser functions do not exist.

- [ ] **Step 3: Implement strict streaming parsers**

Require all mandatory headers from the design, preserve unknown optional columns only in safe parser diagnostics, reject duplicate mandatory headers, and report `{ code, fileType, rowNumber, field, message }` without exposing stack traces.

```ts
export type ParseResult<T> = {
  rows: ParsedRow<T>[];
  headers: string[];
  warnings: ImportIssue[];
};
```

Direction is `LONG` when bought time precedes sold time and `SHORT` when sold time precedes bought time. Entry/exit instants follow direction. A missing duration is `null`, not zero.

- [ ] **Step 4: Verify parser GREEN**

Run:

```powershell
npm test -- src/modules/tradovate
npm run typecheck
```

Expected: parser tests pass, including accounting negatives and UTC normalization.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/tradovate src/test/fixtures
git commit -m "feat: parse Tradovate performance and fills exports"
```

---

### Task 5: Cross-File Validation and Preview Model

**Files:**
- Create: `src/modules/imports/validate-pair.ts`, `src/modules/imports/preview-types.ts`, `src/modules/imports/range.ts`, `src/modules/imports/commission-allocation.ts`
- Create: `src/modules/imports/validate-pair.test.ts`, `src/modules/imports/range.test.ts`, `src/modules/imports/commission-allocation.test.ts`
- Create: `src/test/factories/imports.ts`

**Interfaces:**
- Produces: `validateImportPair(input: ParsedImportPair): ValidationResult`
- Produces: `allocateFillCommission(fill, links): CommissionAllocation[]`
- Produces: `ImportPreview` containing account, proposed range, totals, counts, warnings, and blocking errors
- Consumes: Task 4 parsed rows
- Produces test factories: `pairWithAccounts`, `pairMissingSellFill`, `pairWithExtraFill`, and `makeValidationResult`

- [ ] **Step 1: Write validation tests for accepted and rejected pairs**

```ts
it("rejects multiple accounts", () => {
  const result = validateImportPair(pairWithAccounts("A-1", "A-2"));
  expect(result.errors).toContainEqual(expect.objectContaining({ code: "MULTIPLE_ACCOUNTS" }));
});

it("rejects a missing referenced fill", () => {
  const result = validateImportPair(pairMissingSellFill());
  expect(result.errors).toContainEqual(expect.objectContaining({ code: "MISSING_FILL_REFERENCE" }));
});

it("warns but retains an unmatched extra fill", () => {
  const result = validateImportPair(pairWithExtraFill());
  expect(result.warnings).toContainEqual(expect.objectContaining({ code: "UNMATCHED_FILL" }));
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/imports/validate-pair.test.ts src/modules/imports/range.test.ts src/modules/imports/commission-allocation.test.ts`

Expected: FAIL because validation and allocation modules do not exist.

- [ ] **Step 3: Implement deterministic validation and allocation**

Every referenced Fill must exist. For each Fill, summed linked matched quantity must equal the source Fill quantity. Allocate its commission by matched-quantity ratio using Decimal.js at eight-decimal storage precision; give the remainder to the link ordered last by performance source key so allocations equal source commission exactly.

```ts
export type ValidationResult = {
  accepted: boolean;
  account: { externalId: string; label: string } | null;
  proposedRange: { from: string; to: string } | null;
  performance: ValidatedPerformanceRecord[];
  fills: ValidatedFill[];
  allocations: CommissionAllocation[];
  totals: PreviewTotals;
  errors: ImportIssue[];
  warnings: ImportIssue[];
};
```

- [ ] **Step 4: Verify validation GREEN**

Run:

```powershell
npm test -- src/modules/imports/validate-pair.test.ts src/modules/imports/range.test.ts src/modules/imports/commission-allocation.test.ts
npm test
```

Expected: all focused and full unit tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/imports/validate-pair.ts src/modules/imports/preview-types.ts src/modules/imports/range.ts src/modules/imports/commission-allocation.ts src/modules/imports/*.test.ts
git commit -m "feat: validate paired Tradovate exports"
```

---

### Task 6: Private Storage and Upload Preview

**Files:**
- Create: `src/modules/imports/storage/types.ts`, `src/modules/imports/storage/local-store.ts`, `src/modules/imports/storage/storage-key.ts`
- Create: `src/modules/imports/storage/local-store.test.ts`
- Create: `src/modules/imports/preview-service.ts`, `src/modules/imports/preview-service.test.ts`
- Create: `src/modules/imports/preview-service.test-support.ts`
- Create: `src/app/api/imports/preview/route.ts`, `src/app/api/imports/preview/route.test.ts`
- Create: `src/app/(admin)/imports/new/page.tsx`, `src/components/import-upload-form.tsx`, `src/components/import-preview.tsx`

**Interfaces:**
- Produces: `PrivateObjectStore.put/open/delete`
- Produces: `createImportPreview(command: PreviewCommand): Promise<ImportPreviewDto>`
- Produces: `POST /api/imports/preview` accepting prop firm and two multipart CSV files
- Consumes: Tasks 2–5 auth, database, parsers, and validation
- Produces test support: `requestWithPair`, `unauthorized`, and an isolated local object-store fixture

- [ ] **Step 1: Write storage and route tests**

```ts
it("stores files under randomized keys outside the public root", async () => {
  const stored = await store.put({ kind: "FILLS", name: "../../Fills.csv", stream: Readable.from("a,b") });
  expect(stored.key).toMatch(/^imports\/[a-zA-Z0-9_-]+\/fills\.csv$/);
  expect(stored.key).not.toContain("..");
});

it("requires an authenticated administrator", async () => {
  vi.mocked(requireAdmin).mockRejectedValue(unauthorized());
  expect((await POST(requestWithPair())).status).toBe(401);
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/imports/storage src/modules/imports/preview-service.test.ts src/app/api/imports/preview/route.test.ts`

Expected: FAIL because storage, service, and route are missing.

- [ ] **Step 3: Implement private staging and preview service**

Enforce two files, exact logical file roles, a 25 MiB limit per file, 500,000 parsed rows per file, and a 30-minute preview expiry. Hash file bytes with SHA-256 while storing. Create `imports` and `import_files` audit rows with `PREVIEWED` or `FAILED` status.

The service auto-detects one account, resolves `(prop firm, external account ID)`, blocks mapping conflicts, calculates proposed range and preview estimates, and returns an opaque import ID. If no account field can be read, it accepts a trimmed `manualAccountId`; the manual field is rejected when the file already contains an account. It never changes active fills or performance records.

- [ ] **Step 4: Build two-step upload UI**

Use a prop select containing only the seven seeded firms, two required drop zones, progress/status, detected account, a manual account input shown only when detection fails, editable authoritative range, blocking errors, warnings, Gross/commission/Net preview, and a disabled confirmation button until the preview is accepted.

- [ ] **Step 5: Verify preview flow**

Run:

```powershell
npm test -- src/modules/imports/storage src/modules/imports/preview-service.test.ts src/app/api/imports/preview/route.test.ts
npm run typecheck
npm run lint
```

Expected: all commands exit 0; no preview test mutates trading-data tables.

- [ ] **Step 6: Commit**

```powershell
git add -- src/modules/imports/storage src/modules/imports/preview-service.ts src/modules/imports/preview-service.test.ts src/app/api/imports/preview 'src/app/(admin)/imports/new' src/components/import-upload-form.tsx src/components/import-preview.tsx
git commit -m "feat: preview paired CSV imports privately"
```

---

### Task 7: Authoritative Range Synchronization

**Files:**
- Create: `src/modules/imports/synchronize.ts`, `src/modules/imports/synchronize.test.ts`, `src/modules/imports/repositories.ts`, `src/modules/imports/duplicate.ts`
- Create: `src/modules/imports/synchronize.test-support.ts`
- Create: `src/app/api/imports/[importId]/confirm/route.ts`, `src/app/api/imports/[importId]/confirm/route.test.ts`
- Modify: `src/components/import-preview.tsx`

**Interfaces:**
- Produces: `confirmImport(command: ConfirmImportCommand): Promise<ImportResultDto>`
- Produces: `synchronizeValidatedImport(tx, importId, range, data): Promise<SyncCounts>`
- Consumes: staged immutable files and preview/import ID from Task 6
- Produces test support: `seedExistingAugustData`, `correctedRangeCommand`, `validCommand`, `activeRowOutsideRange`, `snapshotTradingRows`, `beforeSnapshot`, and a repository failure injector

- [ ] **Step 1: Write integration tests for every synchronization outcome**

```ts
it("updates changed rows and inactivates missing rows only inside the confirmed range", async () => {
  await seedExistingAugustData(db);
  const result = await confirmImport(correctedRangeCommand);
  expect(result.counts).toMatchObject({ inserted: 1, updated: 1, unchanged: 1, inactivated: 1 });
  expect(await activeRowOutsideRange(db)).toBe(true);
});

it("rolls back all analytical changes when linkage persistence fails", async () => {
  repository.failOnLinkInsert();
  await expect(confirmImport(validCommand)).rejects.toMatchObject({ code: "IMPORT_TRANSACTION_FAILED" });
  expect(await snapshotTradingRows(db)).toEqual(beforeSnapshot);
});
```

- [ ] **Step 2: Run RED**

Run: `npm run test:integration -- src/modules/imports/synchronize.test.ts src/app/api/imports/[importId]/confirm/route.test.ts`

Expected: FAIL because synchronization is missing.

- [ ] **Step 3: Implement server-side revalidation and transactional synchronization**

Confirmation must reopen and reparse stored files; never trust preview DTO rows from the browser. Validate that the confirmed source-date range covers every Fill and Performance exit Fill source date.

Within one PostgreSQL transaction:

1. Lock the import and prop-account rows.
2. Reject expired, already-processing, or already-succeeded imports.
3. Detect exact duplicate file hashes for the account and return a no-op result.
4. Upsert new/changed/identical/reactivated fills and performance records by source keys and source hashes.
5. Soft-inactivate active rows absent from the replacement set only within the account/source-date range.
6. Replace linkage/allocation rows for changed or reactivated performance records.
7. Verify source commission equals allocation totals.
8. Mark the import `SUCCEEDED` and persist counts/totals.

If the transaction fails, update only the import audit row to `FAILED` in a separate transaction.

- [ ] **Step 4: Connect confirmation UI**

POST `{ from, to, timeZone: "Asia/Seoul" }` to the confirm route, disable repeated clicks, and display inserted/updated/unchanged/inactivated/reactivated counts with financial totals and an import-history link.

- [ ] **Step 5: Verify synchronization GREEN**

Run:

```powershell
npm run test:integration -- src/modules/imports/synchronize.test.ts src/app/api/imports/[importId]/confirm/route.test.ts
npm test
npm run typecheck
```

Expected: all commands exit 0, including rollback and out-of-range preservation tests.

- [ ] **Step 6: Commit**

```powershell
git add -- src/modules/imports/synchronize.ts src/modules/imports/synchronize.test.ts src/modules/imports/repositories.ts src/modules/imports/duplicate.ts 'src/app/api/imports/[importId]/confirm' src/components/import-preview.tsx
git commit -m "feat: synchronize authoritative account ranges"
```

---

### Task 8: Supplied CSV Acceptance and Financial Reconciliation

**Files:**
- Create: `scripts/verify-reference-csv.ts`, `src/modules/imports/reference-verifier.ts`, `src/modules/imports/reference-verifier.test.ts`
- Modify: `.gitignore`, `package.json`

**Interfaces:**
- Produces: `verifyReferencePair(performancePath, fillsPath): Promise<ReferenceReport>`
- Produces: `assertExpectedReferenceReport(report: ReferenceReport): void`
- Produces: `npm run verify:reference -- --performance <path> --fills <path>`
- Consumes: Tasks 4–7 parser, validator, allocation, and synchronization services

- [ ] **Step 1: Write acceptance expectation test**

```ts
it("accepts only the approved reference totals", () => {
  const report = {
    performanceRows: 160,
    fillRows: 226,
    roundTripContracts: "274",
    grossPnl: "2674.00",
    totalCommission: "313.80",
    netPnl: "2360.20",
    wins: 104,
    losses: 54,
    breakEven: 2,
    winRate: "65.00",
    missingFillReferences: 0,
    quantityMismatches: 0,
  } satisfies ReferenceReport;
  expect(() => assertExpectedReferenceReport(report)).not.toThrow();
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/imports/reference-verifier.test.ts`

Expected: FAIL because the verifier is missing.

- [ ] **Step 3: Implement the verifier and private-fixture guard**

The CLI accepts explicit paths, outputs JSON, calls `assertExpectedReferenceReport`, and exits nonzero when any expected value differs. It never copies source CSVs into the repository. Keep `test/fixtures/private/` ignored so account identifiers cannot be committed accidentally.

- [ ] **Step 4: Run against the supplied files**

Run:

```powershell
npm run verify:reference -- --performance "$env:REFERENCE_PERFORMANCE_CSV" --fills "$env:REFERENCE_FILLS_CSV"
```

Expected: JSON contains exactly the values in Step 1 and exits 0.

- [ ] **Step 5: Verify duplicate and corrected-range behavior against a temporary test database**

Run: `npm run test:integration -- src/modules/imports/reference-verifier.test.ts src/modules/imports/synchronize.test.ts`

Expected: first import succeeds, identical pair is a no-op, and the corrected fixture updates/inactivates only in range.

- [ ] **Step 6: Commit**

```powershell
git add scripts/verify-reference-csv.ts src/modules/imports/reference-verifier.ts src/modules/imports/reference-verifier.test.ts .gitignore package.json package-lock.json
git commit -m "test: verify supplied Tradovate reference totals"
```

---

### Task 9: Prop Accounts and Import History

**Files:**
- Create: `src/modules/prop-accounts/service.ts`, `src/modules/prop-accounts/service.test.ts`, `src/modules/prop-accounts/queries.ts`
- Create: `src/modules/prop-accounts/service.test-support.ts`
- Create: `src/modules/imports/history-queries.ts`, `src/modules/imports/history-queries.test.ts`
- Create: `src/app/(admin)/accounts/page.tsx`, `src/app/(admin)/accounts/[accountId]/page.tsx`
- Create: `src/app/(admin)/imports/page.tsx`, `src/app/(admin)/imports/[importId]/page.tsx`
- Create: `src/components/account-table.tsx`, `src/components/import-history-table.tsx`, `src/components/data-quality-badge.tsx`

**Interfaces:**
- Produces: `listPropAccounts`, `updateAccountAlias`, `setAccountStatus`, `resolveMappingConflict`
- Produces: `listImports`, `getImportDetail`
- Consumes: Tasks 2, 3, 6, and 7 audit/domain data
- Produces test support: `countPerformanceRecords` and isolated account fixtures

- [ ] **Step 1: Write service/query tests**

```ts
it("closed accounts are excluded by default but keep their data", async () => {
  await setAccountStatus(accountId, "CLOSED");
  expect(await listPropAccounts({ includeClosed: false })).not.toContainEqual(expect.objectContaining({ id: accountId }));
  expect(await countPerformanceRecords(accountId)).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run RED**

Run: `npm run test:integration -- src/modules/prop-accounts src/modules/imports/history-queries.test.ts`

Expected: FAIL because services and queries do not exist.

- [ ] **Step 3: Implement account and history services**

Alias updates trim whitespace and allow null to restore the source label. Closing never deletes data. Mapping conflict resolution requires an explicit target firm/account pair and records the administrator and timestamp in audit metadata.

History queries return status, firm, account, authoritative range, hashes, row/result counts, totals, warnings, failure code, correlation ID, and duplicate origin.

- [ ] **Step 4: Build pages and verify**

Run:

```powershell
npm run test:integration -- src/modules/prop-accounts src/modules/imports/history-queries.test.ts
npm run typecheck
npm run lint
```

Expected: service tests pass and authenticated pages type-check.

- [ ] **Step 5: Commit**

```powershell
git add -- src/modules/prop-accounts src/modules/imports/history-queries.ts src/modules/imports/history-queries.test.ts 'src/app/(admin)/accounts' 'src/app/(admin)/imports/page.tsx' 'src/app/(admin)/imports/[importId]' src/components/account-table.tsx src/components/import-history-table.tsx src/components/data-quality-badge.tsx
git commit -m "feat: manage prop accounts and import history"
```

---

### Task 10: Shared Portfolio Filters and Analytics Queries

**Files:**
- Create: `src/modules/analytics/filter.ts`, `src/modules/analytics/filter.test.ts`, `src/modules/analytics/types.ts`, `src/modules/analytics/metrics.ts`, `src/modules/analytics/metrics.test.ts`
- Create: `src/modules/analytics/queries.ts`, `src/modules/analytics/queries.test.ts`, `src/modules/analytics/views.sql`
- Create: `src/modules/analytics/filter-presets.ts`, `src/modules/analytics/filter-presets.test.ts`
- Create: `src/modules/analytics/analytics.test-support.ts`
- Create: `src/components/portfolio-filter-bar.tsx`, `src/components/filter-preset-menu.tsx`

**Interfaces:**
- Produces: `PortfolioFilter`, `parsePortfolioFilter(searchParams)`, `serializePortfolioFilter(filter)`
- Produces: `getPortfolioSummary(filter)`, `getPortfolioSeries(filter)`, `getBreakdowns(filter)`
- Produces: `saveFilterPreset`, `deleteFilterPreset`, `listFilterPresets`
- Consumes: active records and allocations from Tasks 3 and 7
- Produces test support: `sampleMultiSelectFilter`, `money`, and seeded aggregation fixtures

- [ ] **Step 1: Write filter and metric-definition tests**

```ts
it("round-trips a multi-firm multi-account filter through URL parameters", () => {
  const encoded = serializePortfolioFilter(sampleMultiSelectFilter);
  expect(parsePortfolioFilter(encoded)).toEqual(sampleMultiSelectFilter);
});

it("returns unavailable for profit factor with no losing pnl", () => {
  expect(calculateProfitFactor([money("10.00"), money("0.00")])).toBeNull();
});

it("computes closed-equity maximum drawdown", () => {
  expect(calculateMaxDrawdown([money("100"), money("-40"), money("-80"), money("50")]).toFixed(2)).toBe("120.00");
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/analytics/filter.test.ts src/modules/analytics/metrics.test.ts`

Expected: FAIL because analytics modules do not exist.

- [ ] **Step 3: Implement normalized filter and pure metric functions**

```ts
export type PortfolioFilter = {
  from: string;
  to: string;
  timeZone: string;
  propFirmIds: string[];
  accountIds: string[];
  symbols: string[];
  directions: Array<"LONG" | "SHORT">;
  outcomes: Array<"WIN" | "LOSS" | "BREAK_EVEN">;
  minQuantity: string | null;
  maxQuantity: string | null;
  pnlMode: "GROSS" | "NET";
};
```

Normalize arrays by sorting/deduplicating, validate ISO dates and IANA timezone, constrain accounts to selected firms, and reflect the normalized filter in URL query parameters.

- [ ] **Step 4: Write and run PostgreSQL query integration tests**

Cover Gross/Net, contracts, record count, rates, mean/median, average win/loss, profit factor, payoff, expectancy, PnL/contract, best/worst, drawdown, streaks, profitable/losing days, daily average/median, best/worst day, concentration, and direction/symbol/quantity/duration/time/weekday/day/week/month/firm/account groupings.

Run: `npm run test:integration -- src/modules/analytics/queries.test.ts src/modules/analytics/filter-presets.test.ts`

Expected: grouped totals reconcile to ungrouped totals for the same filter.

- [ ] **Step 5: Build shared filter UI and verify all checks**

Run:

```powershell
npm test -- src/modules/analytics
npm run test:integration -- src/modules/analytics/queries.test.ts src/modules/analytics/filter-presets.test.ts
npm run typecheck
```

Expected: all analytics tests pass.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/analytics src/components/portfolio-filter-bar.tsx src/components/filter-preset-menu.tsx
git commit -m "feat: query filterable portfolio analytics"
```

---

### Task 11: Main Dashboard and Charts

**Files:**
- Create: `src/app/(admin)/dashboard/page.tsx`, `src/app/(admin)/dashboard/loading.tsx`, `src/app/(admin)/dashboard/error.tsx`
- Create: `src/components/dashboard/kpi-grid.tsx`, `src/components/dashboard/metric-chart.tsx`, `src/components/dashboard/cumulative-pnl-chart.tsx`, `src/components/dashboard/daily-pnl-chart.tsx`, `src/components/dashboard/pnl-histogram.tsx`, `src/components/dashboard/time-of-day-chart.tsx`, `src/components/dashboard/comparison-chart.tsx`, `src/components/dashboard/ranking-table.tsx`, `src/components/dashboard/recent-imports.tsx`
- Create: `src/components/dashboard/dashboard.test.tsx`, `src/components/dashboard/chart-data.ts`, `src/components/dashboard/chart-data.test.ts`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Produces: dashboard route driven entirely by URL `PortfolioFilter`
- Produces: chart adapters accepting decimal-string DTOs from Task 10
- Consumes: Task 9 recent imports/data health and Task 10 analytics DTOs

- [ ] **Step 1: Write dashboard adapter tests**

```tsx
it("uses the selected net values in chart points", () => {
  const points = toCumulativePoints([
    { exitedAt: "2026-08-01T01:00:00.000Z", gross: "100.00", net: "80.00" },
    { exitedAt: "2026-08-01T02:00:00.000Z", gross: "-20.00", net: "-30.00" },
  ], "NET");
  expect(points.map((point) => point.value)).toEqual(["80.00", "50.00"]);
});

it("renders an explanatory empty state", () => {
  render(<DailyPnlChart data={[]} />);
  expect(screen.getByText("선택한 조건에 해당하는 매매 데이터가 없습니다.")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/components/dashboard`

Expected: FAIL because dashboard components are missing.

- [ ] **Step 3: Implement dashboard with server-fetched data and small client charts**

The page parses filters on the server and fetches KPI/series/breakdown/history data in parallel. Only interactive filter and Recharts components use `"use client"`. Apply consistent positive/negative/neutral colors and exact-value tooltips.

Render KPI cards for Net, Gross, win rate, profit factor, contracts, and drawdown; cumulative line, daily bars, histogram, time-of-day, long/short, symbol, firm/account ranking, recent imports, and data-health warnings.

- [ ] **Step 4: Verify dashboard**

Run:

```powershell
npm test -- src/components/dashboard
npm run typecheck
npm run lint
npm run build
```

Expected: all commands exit 0 and `/` redirects authenticated users to `/dashboard`.

- [ ] **Step 5: Commit**

```powershell
git add -- 'src/app/(admin)/dashboard' src/components/dashboard src/app/page.tsx
git commit -m "feat: visualize prop trading performance dashboard"
```

---

### Task 12: Trade-Record Detail and Safe CSV Export

**Files:**
- Create: `src/modules/analytics/record-query.ts`, `src/modules/analytics/record-query.test.ts`, `src/modules/analytics/export-csv.ts`, `src/modules/analytics/export-csv.test.ts`
- Create: `src/modules/analytics/record-query.test-support.ts`
- Create: `src/app/(admin)/records/page.tsx`, `src/app/(admin)/records/[recordId]/page.tsx`
- Create: `src/app/api/records/export/route.ts`, `src/app/api/records/export/route.test.ts`
- Create: `src/components/record-table.tsx`, `src/components/fill-link-detail.tsx`, `src/components/pagination.tsx`

**Interfaces:**
- Produces: `listPerformanceRecords(filter, page, sort): Promise<Page<RecordDto>>`
- Produces: `getPerformanceRecordDetail(recordId): Promise<RecordDetailDto | null>`
- Produces: `escapeSpreadsheetCell(value: string): string`
- Produces: authenticated `GET /api/records/export` using the same `PortfolioFilter`
- Produces test support: `seedRecordsWithSameExit`, `intersection`, `sortByExitDesc`, and an isolated record-query fixture

- [ ] **Step 1: Write pagination and formula-escaping tests**

```ts
it.each(["=1+1", "+SUM(A:A)", "-2+3", "@cmd"])("escapes formula-like value %s", (value) => {
  expect(escapeSpreadsheetCell(value)).toBe(`'${value}`);
});

it("uses a stable id tie-breaker for pagination", async () => {
  const first = await listPerformanceRecords(filter, { cursor: null, limit: 50 }, sortByExitDesc);
  const second = await listPerformanceRecords(filter, { cursor: first.nextCursor, limit: 50 }, sortByExitDesc);
  expect(intersection(first.items, second.items)).toHaveLength(0);
});
```

- [ ] **Step 2: Run RED**

Run: `npm test -- src/modules/analytics/export-csv.test.ts src/modules/analytics/record-query.test.ts src/app/api/records/export/route.test.ts`

Expected: FAIL because detail/export modules are missing.

- [ ] **Step 3: Implement detail queries and export**

The table/query includes exit date, symbol, direction, quantity, prices, Gross, allocated commission, Net, entry/exit, duration, firm, and account. Support server sorting, search, normalized filters, cursor pagination, Gross/Net mode, and Performance-to-Fill inspection. Normal user views exclude inactive rows; import audit links may explicitly request inactive lineage.

Export the current filtered active result with a UTF-8 BOM, stable column order, safe quoting, and formula-prefix escaping. Require `requireAdmin` and cap one export at 250,000 rows with a clear 413 response.

- [ ] **Step 4: Verify records and export**

Run:

```powershell
npm test -- src/modules/analytics src/app/api/records/export/route.test.ts
npm run test:integration -- src/modules/analytics/record-query.test.ts
npm run typecheck
```

Expected: all commands exit 0 and filtered export totals equal filtered table totals.

- [ ] **Step 5: Commit**

```powershell
git add -- src/modules/analytics/record-query.ts src/modules/analytics/record-query.test.ts src/modules/analytics/export-csv.ts src/modules/analytics/export-csv.test.ts 'src/app/(admin)/records' src/app/api/records/export src/components/record-table.tsx src/components/fill-link-detail.tsx src/components/pagination.tsx
git commit -m "feat: inspect and export trading records"
```

---

### Task 13: End-to-End Verification, Security Hardening, and Deployment

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/auth.setup.ts`, `tests/e2e/import-flow.spec.ts`, `tests/e2e/dashboard-filter.spec.ts`, `tests/e2e/history-records.spec.ts`
- Create: `src/modules/imports/storage/s3-store.ts`, `src/modules/imports/storage/s3-store.test.ts`, `src/modules/imports/storage/index.ts`
- Create: `src/app/error.tsx`, `src/app/global-error.tsx`, `src/modules/observability/logger.ts`, `src/modules/observability/errors.ts`
- Create: `Dockerfile`, `.dockerignore`, `README.md`, `docs/operations/deployment.md`, `docs/operations/backup-restore.md`
- Modify: `.env.example`, `next.config.ts`, `package.json`

**Interfaces:**
- Produces: `createPrivateObjectStore(env): PrivateObjectStore`
- Produces: production container, health check, environment contract, migration/start instructions, backup/restore procedure
- Consumes: the complete MVP application

- [ ] **Step 1: Write end-to-end flows before hardening**

```ts
test("administrator previews and confirms a paired import", async ({ page }) => {
  await page.goto("/imports/new");
  await page.getByLabel("프랍펌").selectOption("APEX");
  await page.getByLabel("Performance.csv").setInputFiles("src/test/fixtures/performance-small.csv");
  await page.getByLabel("Fills.csv").setInputFiles("src/test/fixtures/fills-small.csv");
  await page.getByRole("button", { name: "검증하기" }).click();
  await expect(page.getByText("계좌 확인 완료")).toBeVisible();
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await expect(page.getByText("동기화가 완료되었습니다.")).toBeVisible();
});
```

Also cover unauthenticated redirect, duplicate no-op, corrected-range inactivation, multi-firm/account dashboard filters, import detail, record detail, and filtered CSV download.

- [ ] **Step 2: Run E2E RED**

Run: `npm run test:e2e`

Expected: at least one flow fails until test database reset, stable selectors, and production-like startup are wired.

- [ ] **Step 3: Implement hardening and S3-compatible storage adapter**

Install production storage and structured logging dependencies:

```powershell
npm install @aws-sdk/client-s3@latest pino@latest
```

Select storage with `PRIVATE_STORAGE_DRIVER=local|s3`. The S3 adapter uses private objects, randomized keys, server-side encryption, and authenticated proxy downloads. Add stable application error codes, correlation IDs, structured logs with CSV bodies and secrets redacted, authenticated page/route guards, CSP/security headers, request/file/row/export limits, and production-only secure cookies/HTTPS assumptions.

- [ ] **Step 4: Document exact local and deployment operations**

README must contain:

```powershell
Copy-Item .env.example .env.local
docker compose up -d postgres
npm ci
npm run db:migrate
npm run admin:create -- --email admin@example.com --name Admin
npm run dev
```

Document PostgreSQL backup with `pg_dump`, restore into a new database before cutover, private object-store backup, migration ordering, environment variables, health checks, and rollback to the previous application image without reversing already-applied migrations.

- [ ] **Step 5: Run the complete verification matrix**

Run:

```powershell
npm test
npm run test:integration
npm run test:e2e
npm run typecheck
npm run lint
npm run build
npm run verify:reference -- --performance "$env:REFERENCE_PERFORMANCE_CSV" --fills "$env:REFERENCE_FILLS_CSV"
```

Expected: every command exits 0; the reference verifier reports 160 Performance rows, 226 Fills, 274 contracts, `$2,674.00` Gross, `$313.80` commission, `$2,360.20` Net, 104 wins, 54 losses, 2 break-even, a `65.00%` win rate, and zero missing/mismatched Fill links.

- [ ] **Step 6: Inspect final security invariants**

Run:

```powershell
rg -n -i "tradovate.*(password|username)|placeOrder|modifyOrder|cancelOrder|liquidate|orderStrategy" src
rg -n "NEXT_PUBLIC_.*(SECRET|DATABASE|PASSWORD)|console\.log\(.*(password|csv|session)" src
git status --short
```

Expected: the first two searches return no matches; Git status contains no `.env`, original CSV, database dump, or upload object.

- [ ] **Step 7: Commit**

```powershell
git add playwright.config.ts tests/e2e src/modules/imports/storage src/app/error.tsx src/app/global-error.tsx src/modules/observability Dockerfile .dockerignore README.md docs/operations .env.example next.config.ts package.json package-lock.json
git commit -m "feat: harden and verify prop analytics admin"
```

---

## Final Acceptance Checklist

- [ ] Local PostgreSQL, migrations, administrator setup, and `localhost` application start from a clean clone.
- [ ] Every page and file endpoint except login and health requires an administrator session.
- [ ] The seven approved firms appear and all use the generic Tradovate parser.
- [ ] Paired upload rejects missing files, bad headers, multiple accounts, missing fill links, quantity mismatches, and invalid ranges.
- [ ] Preview never mutates active analytical data.
- [ ] Exact duplicate import is a no-op.
- [ ] Corrected complete range inserts, updates, skips, reactivates, and soft-inactivates only inside the confirmed account/source-date range.
- [ ] Transaction failure leaves active portfolio data unchanged and records a failed audit.
- [ ] Supplied August files reproduce all reference counts and financial totals exactly.
- [ ] Firm/account multi-select and month/custom range drive every KPI, chart, ranking, table, and export consistently.
- [ ] Named filter presets can be saved, reapplied, and deleted by the administrator.
- [ ] Dashboard, account management, import history, record detail, and filtered export work end to end.
- [ ] Original CSVs remain private; formula-like export cells are escaped.
- [ ] No trading credential, API authentication, or execution capability exists anywhere in the application.
- [ ] Unit, integration, E2E, typecheck, lint, build, and reference-verification commands all pass.
