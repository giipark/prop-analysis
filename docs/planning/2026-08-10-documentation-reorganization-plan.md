# Project Documentation Reorganization Implementation Plan

Status: Current

**Documentation index:** [README](../README.md)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the legacy generator-oriented documentation hierarchy with a product-oriented, linked, non-duplicative documentation system before Admin application implementation begins.

**Architecture:** Extract canonical business rules, component behavior, shared concerns, operational guidance, decisions, and reference material from the two existing design documents. Preserve the two implementation plans under `docs/planning/`, remove the legacy hierarchy only after content and links are verified, and make `docs/README.md` the sole navigation entry point.

**Tech Stack:** Markdown, Git, PowerShell, and a small Node.js link-verification script using only built-in modules.

## Global Constraints

- Canonical top-level areas are exactly `domains`, `components`, `cross-cutting`, `operations`, `decisions`, `reference`, and `planning`.
- Use lowercase kebab-case filenames except `README.md`.
- A rule has one canonical home; other documents link to it instead of copying it.
- Preserve every task step and acceptance criterion in both existing implementation plans.
- Preserve the documentation architecture specification under `docs/planning/`.
- Do not expose original CSV bodies, account identifiers, Tradovate credentials, local download paths, or secrets.
- Mark approved but unimplemented operational behavior as `Planned`.
- Use relative Markdown links for every documentation cross-reference.
- Remove the complete legacy generator-specific hierarchy only after extraction and link verification.
- Do not modify or commit `work/`.

## Final File Map

```text
docs/
├── README.md
├── domains/
│   ├── prop-trading-data.md
│   ├── import-synchronization.md
│   └── analytics-metrics.md
├── components/
│   ├── prop-analytics-admin.md
│   ├── tradovate-csv-import.md
│   └── tradovate-readonly-probe.md
├── cross-cutting/
│   ├── security-and-privacy.md
│   ├── data-quality-and-financial-precision.md
│   └── testing-and-acceptance.md
├── operations/
│   └── runtime-deployment-and-recovery.md
├── decisions/
│   ├── 0001-manual-csv-ingestion.md
│   ├── 0002-web-first-nextjs-postgresql.md
│   └── 0003-python-pandas-for-phase-2.md
├── reference/
│   ├── glossary.md
│   ├── tradovate-csv-schema.md
│   └── sample-data-baseline.md
└── planning/
    ├── 2026-08-09-tradovate-readonly-probe.md
    ├── 2026-08-10-documentation-architecture.md
    ├── 2026-08-10-documentation-reorganization-plan.md
    └── 2026-08-10-prop-analytics-admin.md
```

---

### Task 1: Reference Material and Architecture Decisions

**Files:**
- Create: `docs/reference/glossary.md`
- Create: `docs/reference/tradovate-csv-schema.md`
- Create: `docs/reference/sample-data-baseline.md`
- Create: `docs/decisions/0001-manual-csv-ingestion.md`
- Create: `docs/decisions/0002-web-first-nextjs-postgresql.md`
- Create: `docs/decisions/0003-python-pandas-for-phase-2.md`
- Read: `docs/superpowers/specs/2026-08-10-tradovate-prop-analytics-admin-design.md`

**Interfaces:**
- Produces canonical terms, source headers, sample values, and accepted architecture choices used by every later document.
- Consumes the approved Admin design and the supplied CSV analysis already summarized there.

- [x] **Step 1: Record the RED precondition**

Run:

```powershell
@(
  'docs/reference/glossary.md',
  'docs/reference/tradovate-csv-schema.md',
  'docs/reference/sample-data-baseline.md',
  'docs/decisions/0001-manual-csv-ingestion.md',
  'docs/decisions/0002-web-first-nextjs-postgresql.md',
  'docs/decisions/0003-python-pandas-for-phase-2.md'
) | ForEach-Object { if (-not (Test-Path -LiteralPath $_)) { Write-Error "Missing $_" } }
```

Expected: nonzero exit because all six canonical documents are absent.

- [x] **Step 2: Write the three reference documents**

`glossary.md` defines Prop firm, Prop account, Fill, Performance record, source key, round-trip contracts, Gross PnL, allocated commission, realized Net PnL, source trade date, authoritative range, soft inactive, and strategy-level trade. It explicitly states that Performance row count is not a definitive strategy-level trade count.

`tradovate-csv-schema.md` records the exact 13 Performance headers and 25 Fills headers from the supplied files, mandatory versus optional fields, UTC `_timestamp`, source `_tradeDate`, account detection from `_accountId`/`Account`, and accounting negatives such as `$(160.00)`.

`sample-data-baseline.md` records only non-sensitive acceptance values: 160 Performance rows, 226 Fills, 274 round-trip contracts, Gross `$2,674.00`, commission `$313.80`, Net `$2,360.20`, 104 wins, 54 losses, 2 break-even, `65.00%` win rate, and zero missing/mismatched Fill links.

- [x] **Step 3: Write the three accepted decision records**

Use this exact section shape in each ADR:

```markdown
# NNNN. Decision title

- Status: Accepted
- Date: 2026-08-10
- Supersedes: None
- Superseded by: None

## Context
## Decision
## Consequences
```

ADR 0001 selects paired manual Performance/Fills uploads because prop credentials alone do not provide supported API access. ADR 0002 selects a localhost-developed but deployable Next.js/PostgreSQL web architecture. ADR 0003 keeps the MVP TypeScript/PostgreSQL analytics path and introduces a Python/Pandas analysis service in Phase 2 for rolling, correlation, behavioral, and advanced statistical analysis while Recharts remains the browser visualization layer.

- [x] **Step 4: Verify reference and decision content**

Run:

```powershell
rg -n 'Performance record|round-trip contracts|strategy-level trade' docs/reference/glossary.md
rg -n 'buyFillId|sellFillId|_accountId|commission|\$\(160\.00\)' docs/reference/tradovate-csv-schema.md
rg -n '160|226|274|2,674\.00|313\.80|2,360\.20|65\.00%' docs/reference/sample-data-baseline.md
rg -n 'Status: Accepted|## Context|## Decision|## Consequences' docs/decisions
```

Expected: every command finds all named canonical values and sections.

- [x] **Step 5: Commit**

```powershell
git add -- docs/reference docs/decisions
git commit -m "docs: add trading references and decisions"
```

---

### Task 2: Domain Documentation

**Files:**
- Create: `docs/domains/prop-trading-data.md`
- Create: `docs/domains/import-synchronization.md`
- Create: `docs/domains/analytics-metrics.md`
- Read: `docs/reference/glossary.md`
- Read: `docs/reference/tradovate-csv-schema.md`
- Read: `docs/superpowers/specs/2026-08-10-tradovate-prop-analytics-admin-design.md`

**Interfaces:**
- Produces canonical business rules for identity, source data, synchronization, metrics, filters, and aggregation.
- Consumes the reference vocabulary and exact source schema from Task 1.

- [x] **Step 1: Record the RED precondition**

Run:

```powershell
@(
  'docs/domains/prop-trading-data.md',
  'docs/domains/import-synchronization.md',
  'docs/domains/analytics-metrics.md'
) | ForEach-Object { if (-not (Test-Path -LiteralPath $_)) { Write-Error "Missing $_" } }
```

Expected: nonzero exit because the three domain documents are absent.

- [x] **Step 2: Write `prop-trading-data.md`**

Include the seven firm names, unique prop-account identity, mapping conflicts, Performance and Fill source keys, normalized fields, UTC/source-date rules, direction derivation, Performance-to-Fill many-to-many linkage, proportional commission allocation, and the distinction between records, contracts, and strategy trades. Link to `../reference/glossary.md` and `../reference/tradovate-csv-schema.md` instead of repeating header lists.

- [x] **Step 3: Write `import-synchronization.md`**

Define one account plus two files as the import unit; multi-account rejection; automatic account/range proposal; manual account fallback only when detection fails; administrator confirmation of the authoritative source-date range; INSERT, UPDATE, SKIP, REACTIVATE, and SOFT INACTIVATE rules; file-pair duplicate no-op; out-of-range preservation; transaction rollback; audit results; and the reappearance/reactivation rule.

- [x] **Step 4: Write `analytics-metrics.md`**

Define active realized records by exit timestamp in selected display timezone, Gross/allocated commission/Net, contracts and Performance count, win/loss/break-even, average/median, average win/loss, profit factor, payoff, expectancy, PnL per contract, best/worst, closed-equity drawdown, streaks, daily statistics, best-day concentration, filter dimensions, grouping dimensions, URL filter state, and null behavior for zero denominators.

- [x] **Step 5: Verify domain ownership and links**

Run:

```powershell
rg -n 'APEX|라이프업|Lucid|Tradeify|TPT|Legends Trading|Tradeday' docs/domains/prop-trading-data.md
rg -n 'INSERT|UPDATE|SKIP|REACTIVATE|SOFT INACTIVATE|transaction' docs/domains/import-synchronization.md
rg -n 'Profit factor|Payoff|Expectancy|drawdown|zero denominator' docs/domains/analytics-metrics.md
rg -n '\.\./reference/(glossary|tradovate-csv-schema)\.md' docs/domains
```

Expected: each canonical rule and reference link is present.

- [x] **Step 6: Commit**

```powershell
git add -- docs/domains
git commit -m "docs: define prop analytics domains"
```

---

### Task 3: Components, Cross-Cutting Rules, and Operations

**Files:**
- Create: `docs/components/prop-analytics-admin.md`
- Create: `docs/components/tradovate-csv-import.md`
- Create: `docs/components/tradovate-readonly-probe.md`
- Create: `docs/cross-cutting/security-and-privacy.md`
- Create: `docs/cross-cutting/data-quality-and-financial-precision.md`
- Create: `docs/cross-cutting/testing-and-acceptance.md`
- Create: `docs/operations/runtime-deployment-and-recovery.md`
- Read: `docs/superpowers/specs/2026-08-09-apex-tradovate-readonly-probe-design.md`
- Read: `docs/superpowers/specs/2026-08-10-tradovate-prop-analytics-admin-design.md`
- Read: `docs/domains/*.md`, `docs/reference/*.md`, `docs/decisions/*.md`

**Interfaces:**
- Produces system-boundary documents linked to canonical domain, decision, reference, and shared rules.
- Consumes all canonical material created by Tasks 1–2.

- [x] **Step 1: Record the RED precondition**

Run:

```powershell
@(
  'docs/components/prop-analytics-admin.md',
  'docs/components/tradovate-csv-import.md',
  'docs/components/tradovate-readonly-probe.md',
  'docs/cross-cutting/security-and-privacy.md',
  'docs/cross-cutting/data-quality-and-financial-precision.md',
  'docs/cross-cutting/testing-and-acceptance.md',
  'docs/operations/runtime-deployment-and-recovery.md'
) | ForEach-Object { if (-not (Test-Path -LiteralPath $_)) { Write-Error "Missing $_" } }
```

Expected: nonzero exit because all seven documents are absent.

- [x] **Step 2: Write component documents**

`prop-analytics-admin.md` owns purpose, MVP scope, Next.js/PostgreSQL architecture, module boundaries, authenticated pages, global filter behavior, dashboard widgets, accounts, import history, record detail/export, error presentation, and Phase 2 boundaries. It links to domain and cross-cutting documents for rules.

`tradovate-csv-import.md` owns the upload form, paired-file requirement, private staging, parser/validator sequence, preview DTO, confirmation boundary, result UI, and stable error codes. It links to domain synchronization and reference schema instead of repeating them.

`tradovate-readonly-probe.md` records the historical experiment's objective, deny-by-default request policy, one authentication request limit, sanitized results, one-shot execution behavior, observed API-access limitation, and Historical status. It must not contain credentials or suggest the Probe is part of the Admin ingestion path.

- [x] **Step 3: Write cross-cutting documents**

`security-and-privacy.md` owns administrator authentication, private files, secret/log redaction, authenticated file routes, upload limits, spreadsheet-formula escaping, parameterized queries, HTTPS/cookies, no Tradovate credentials, and the absolute no-trading boundary.

`data-quality-and-financial-precision.md` owns UTC storage, `Asia/Seoul` display default, source trade date, PostgreSQL/Decimal.js eight-decimal storage, two-decimal display, accounting negatives, source/file/row hashes, blocking error versus warning classification, soft inactive lineage, and correlation IDs.

`testing-and-acceptance.md` owns parser/metric/allocation/validation/repository/synchronization/auth/E2E test categories, rollback and duplicate tests, the reference verifier, and a link to `../reference/sample-data-baseline.md` rather than repeating its totals.

- [x] **Step 4: Write the operations document**

Start with `Status: Planned`. Document the intended localhost topology, PostgreSQL Docker Compose, migrations, masked administrator bootstrap, private local upload directory, future S3-compatible storage, production HTTPS, health checks, PostgreSQL/object backup, restore into a new database, application-image rollback, and the statement that runtime commands become Current only after the relevant implementation task passes.

- [x] **Step 5: Verify links and responsibility boundaries**

Run:

```powershell
rg -n '^Status: Historical|deny-by-default|one authentication request' docs/components/tradovate-readonly-probe.md
rg -n 'no-trading|credentials|private|formula' docs/cross-cutting/security-and-privacy.md
rg -n 'UTC|Asia/Seoul|eight-decimal|source hash' docs/cross-cutting/data-quality-and-financial-precision.md
rg -n '^Status: Planned|Docker Compose|backup|restore|rollback' docs/operations/runtime-deployment-and-recovery.md
rg -n '\.\./(domains|cross-cutting|reference|decisions)/' docs/components
```

Expected: status labels, shared rules, operational safeguards, and relative links are present.

- [x] **Step 6: Commit**

```powershell
git add -- docs/components docs/cross-cutting docs/operations
git commit -m "docs: document components and shared concerns"
```

---

### Task 4: Preserve Plans and Remove Legacy Sources

**Files:**
- Move: `docs/superpowers/plans/2026-08-09-apex-tradovate-readonly-probe.md` → `docs/planning/2026-08-09-tradovate-readonly-probe.md`
- Move: `docs/superpowers/plans/2026-08-10-tradovate-prop-analytics-admin.md` → `docs/planning/2026-08-10-prop-analytics-admin.md`
- Modify: `docs/planning/2026-08-10-prop-analytics-admin.md`
- Delete: `docs/superpowers/specs/2026-08-09-apex-tradovate-readonly-probe-design.md`
- Delete: `docs/superpowers/specs/2026-08-10-tradovate-prop-analytics-admin-design.md`
- Delete: empty legacy directories under `docs/`

**Interfaces:**
- Produces the final planning history with links to canonical current documentation.
- Consumes the replacement documents verified by Tasks 1–3.

- [x] **Step 1: Capture plan-integrity baselines before moves**

Run:

```powershell
$probeTasks = (Select-String -Path 'docs/superpowers/plans/2026-08-09-apex-tradovate-readonly-probe.md' -Pattern '^### Task ').Count
$adminTasks = (Select-String -Path 'docs/superpowers/plans/2026-08-10-tradovate-prop-analytics-admin.md' -Pattern '^### Task ').Count
"probe=$probeTasks admin=$adminTasks"
```

Expected: `probe=6 admin=13`.

- [x] **Step 2: Move plans with Git history**

Run:

```powershell
git mv 'docs/superpowers/plans/2026-08-09-apex-tradovate-readonly-probe.md' 'docs/planning/2026-08-09-tradovate-readonly-probe.md'
git mv 'docs/superpowers/plans/2026-08-10-tradovate-prop-analytics-admin.md' 'docs/planning/2026-08-10-prop-analytics-admin.md'
```

- [x] **Step 3: Add canonical-document links to the Admin plan**

Immediately after its header, add links to:

```markdown
**Canonical documentation:** [Admin component](../components/prop-analytics-admin.md), [trading data](../domains/prop-trading-data.md), [synchronization](../domains/import-synchronization.md), [analytics metrics](../domains/analytics-metrics.md), and [testing](../cross-cutting/testing-and-acceptance.md).
```

Add `Status: Historical` and a link to `../components/tradovate-readonly-probe.md` at the top of the Probe plan.

Replace both user-specific reference-verification commands in the Admin plan with environment-variable inputs:

```powershell
npm run verify:reference -- --performance "$env:REFERENCE_PERFORMANCE_CSV" --fills "$env:REFERENCE_FILLS_CSV"
```

The moved plans must not contain a drive-qualified user profile or Downloads path.

- [x] **Step 4: Delete replaced design sources and empty directories**

Use `apply_patch` to delete the two source design files after confirming their content is represented in Tasks 1–3. Remove only the now-empty legacy directories; do not touch any path outside `docs/`.

- [x] **Step 5: Verify plan integrity and legacy removal**

Run:

```powershell
$probeTasks = (Select-String -Path 'docs/planning/2026-08-09-tradovate-readonly-probe.md' -Pattern '^### Task ').Count
$adminTasks = (Select-String -Path 'docs/planning/2026-08-10-prop-analytics-admin.md' -Pattern '^### Task ').Count
"probe=$probeTasks admin=$adminTasks"
Get-ChildItem -LiteralPath docs -Recurse | Where-Object { $_.FullName -match 'superpowers' }
```

Expected: `probe=6 admin=13`; the second command returns no paths.

- [x] **Step 6: Commit**

```powershell
git add -A -- docs
git commit -m "docs: move plans into product documentation"
```

---

### Task 5: Documentation Index and Automated Link Verification

**Files:**
- Create: `docs/README.md`
- Create: `scripts/check-doc-links.mjs`
- Modify: `docs/planning/2026-08-10-documentation-architecture.md`
- Modify: `docs/planning/2026-08-10-documentation-reorganization-plan.md`

**Interfaces:**
- Produces: `node --preserve-symlinks-main scripts/check-doc-links.mjs`, returning exit 0 only when all local Markdown links and headings resolve.
- Produces the sole documentation navigation entry point with Current, Planned, Historical, and Superseded statuses.
- Consumes every final document from Tasks 1–4.

- [x] **Step 1: Write the link checker and observe RED**

The script recursively reads `docs/**/*.md`, extracts non-HTTP Markdown links, resolves paths relative to each source file, validates file existence, slugifies headings using lowercase/hyphen semantics, validates heading fragments, rejects absolute filesystem paths, and reports each failure as `source:line -> target`.

Run: `node --preserve-symlinks-main scripts/check-doc-links.mjs`

Expected: FAIL before `docs/README.md` and all planned cross-links exist.

- [x] **Step 2: Write `docs/README.md`**

Include:

1. Purpose and the rule that README is the canonical entry point
2. Reading order: README → decisions/reference → domains → components → cross-cutting → operations → planning
3. A responsibility table for all seven directories
4. A linked document index with one of the four allowed statuses on every row
5. Current project state: Admin implementation is Planned; read-only Probe is Historical
6. Naming, linking, canonical-source, sensitive-data, and status-label rules

- [x] **Step 3: Update migration documents to their final state**

Update the architecture spec and this plan so their links point only to final paths. Mark this reorganization plan's completed checkboxes as execution progresses; do not change the Admin implementation plan's unchecked task boxes.

- [x] **Step 4: Run full documentation verification**

Run:

```powershell
node --preserve-symlinks-main scripts/check-doc-links.mjs
$areas = @('domains','components','cross-cutting','operations','decisions','reference','planning')
$areas | ForEach-Object { if (-not (Test-Path -LiteralPath "docs/$_")) { Write-Error "Missing docs/$_" } }
$localPaths = Get-ChildItem -LiteralPath docs -Recurse -Filter '*.md' | Select-String -Pattern '[A-Za-z]:\\Users\\'
if ($localPaths) { $localPaths; throw 'Local user path found in documentation' }
Get-ChildItem -LiteralPath docs -Recurse | Where-Object { $_.FullName -match 'superpowers' }
$adminTasks = (Select-String -Path 'docs/planning/2026-08-10-prop-analytics-admin.md' -Pattern '^### Task ').Count
$probeTasks = (Select-String -Path 'docs/planning/2026-08-09-tradovate-readonly-probe.md' -Pattern '^### Task ').Count
"admin=$adminTasks probe=$probeTasks"
git diff --check
```

Expected:

- Link checker exits 0.
- All seven area checks pass.
- Sensitive/local-path search returns no matches.
- Legacy path search returns no paths.
- Plan counts are `admin=13 probe=6`.
- `git diff --check` exits 0.

- [x] **Step 5: Review canonical-source duplication**

Run:

```powershell
rg -l 'Profit factor is|INSERT.*UPDATE.*SKIP|buyFillId,sellFillId|Gross PnL.*2,674' docs/domains docs/reference docs/components docs/cross-cutting docs/operations docs/decisions
```

Expected: each exact rule/list/value pattern appears in only its designated canonical domain or reference document; other documents contain relative links.

- [x] **Step 6: Commit**

```powershell
git add -- docs scripts/check-doc-links.mjs
git commit -m "docs: add documentation index and link checks"
```

## Final Verification

Run:

```powershell
node --preserve-symlinks-main scripts/check-doc-links.mjs
rg --files docs
git status --short
```

Expected: link check exits 0, file listing matches the final map, and only the intentionally untracked `work/` directory remains outside the documentation commit.
