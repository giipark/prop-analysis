# Documentation Architecture

Status: Current

**Documentation index:** [README](../README.md)

## Goal

Reorganize project documentation around the product and system rather than the tool that produced the documents. Remove the legacy generator-specific hierarchy, split mixed design specifications by responsibility, preserve implementation plans, and make `docs/README.md` the canonical navigation entry point.

This documentation reorganization must finish before implementation of the Prop Analytics Admin begins.

## Top-Level Structure

```text
docs/
├── README.md
├── domains/
├── components/
├── cross-cutting/
├── operations/
├── decisions/
├── reference/
└── planning/
```

Each top-level directory owns one kind of information. A rule has one canonical home; other documents link to it instead of copying it.

## Directory Responsibilities

### `domains/`

Business concepts and rules that remain valid even if the framework or UI changes:

- Prop firms and prop accounts
- Tradovate Performance and Fill semantics
- Authoritative range synchronization
- PnL, commission, win/loss, drawdown, and aggregation definitions

Initial documents:

- `prop-trading-data.md`
- `import-synchronization.md`
- `analytics-metrics.md`

### `components/`

Deployable or independently understandable system parts, their inputs, outputs, dependencies, and failure behavior:

- Admin web application
- CSV import pipeline
- Dashboard and record explorer
- Historical Tradovate read-only probe

Initial documents:

- `prop-analytics-admin.md`
- `tradovate-csv-import.md`
- `tradovate-readonly-probe.md`

Dashboard and record-explorer behavior stays in `prop-analytics-admin.md` until either component gains an independent lifecycle. This avoids premature document fragmentation.

### `cross-cutting/`

Rules that apply to multiple domains and components:

- Security, authentication, privacy, and the absolute no-trading boundary
- UTC storage, display timezone, exact decimal arithmetic, data-quality classification, and audit lineage
- Unit, integration, end-to-end, and reference-dataset acceptance strategy

Initial documents:

- `security-and-privacy.md`
- `data-quality-and-financial-precision.md`
- `testing-and-acceptance.md`

### `operations/`

How the system is operated rather than how it is designed:

- Local development and PostgreSQL startup
- Database migration and administrator bootstrap
- Deployment and private object storage
- Backup, restore, health checks, and rollback

Initial document:

- `runtime-deployment-and-recovery.md`

Operational steps that cannot run yet must be labeled `Planned`. The document must not claim an unimplemented command or service is available.

### `decisions/`

Short architecture decision records explaining why a material choice was made. Decision records are append-only after acceptance; a later decision supersedes an earlier one rather than rewriting history.

Initial records:

- `0001-manual-csv-ingestion.md`
- `0002-web-first-nextjs-postgresql.md`
- `0003-python-pandas-for-phase-2.md`

Each record contains Status, Context, Decision, Consequences, and Supersedes/Superseded-by metadata.

### `reference/`

Lookup material that describes source formats and agreed terminology without owning business behavior:

- `glossary.md`
- `tradovate-csv-schema.md`
- `sample-data-baseline.md`

The CSV schema lists actual headers from Performance and Fills. The sample baseline records the supplied August dataset counts and reconciled totals without including account identifiers or original CSV bodies.

### `planning/`

Time-bound execution documents:

- `2026-08-09-tradovate-readonly-probe.md`
- `2026-08-10-prop-analytics-admin.md`
- This documentation architecture specification
- The documentation reorganization implementation plan

Plans may describe intended files and future steps. Current domain or component behavior must never be inferred solely from a plan.

## Migration Map

The two existing design specifications are source material, not files to rename wholesale.

### Prop Analytics Admin design

- Purpose, scope, UI, and component boundaries → `components/prop-analytics-admin.md`
- CSV upload and validation flow → `components/tradovate-csv-import.md`
- Firms, accounts, source rows, source keys, linkage → `domains/prop-trading-data.md`
- Authoritative replacement semantics → `domains/import-synchronization.md`
- Metric and filter definitions → `domains/analytics-metrics.md`
- Security and privacy → `cross-cutting/security-and-privacy.md`
- Time, decimals, warnings, audit lineage → `cross-cutting/data-quality-and-financial-precision.md`
- Test matrix and August acceptance values → `cross-cutting/testing-and-acceptance.md` and `reference/sample-data-baseline.md`
- Runtime, storage, deployment, and recovery → `operations/runtime-deployment-and-recovery.md`
- Chosen architecture and future Python analysis → `decisions/`

### Tradovate read-only probe design

- Probe boundaries, modules, data flow, and safe failure behavior → `components/tradovate-readonly-probe.md`
- No-trading safety rules shared with the Admin → `cross-cutting/security-and-privacy.md`
- Probe tests and success criteria → component document, linked to the shared testing strategy
- Implementation steps → renamed planning document

After extraction and link verification, both old design files and the empty legacy generator-specific directories are removed.

## `docs/README.md`

The README is the sole documentation entry point. It contains:

1. Project documentation purpose
2. Recommended reading order
3. Directory responsibility table
4. Linked document index with status labels
5. Current implementation status
6. Documentation rules and naming conventions

Allowed status labels are:

- `Current`: describes behavior or a decision already accepted for the current product
- `Planned`: describes approved work that is not implemented
- `Historical`: preserved experiment or completed/abandoned execution context
- `Superseded`: retained decision record replaced by a newer record

## Linking and Naming Rules

- Use lowercase kebab-case filenames, except `README.md`.
- Use relative Markdown links inside `docs/`.
- Do not use generator or agent names as documentation categories, paths, or document links.
- Do not link to local user download paths or expose account IDs.
- Domain documents link to reference schemas; components link to domain and cross-cutting rules.
- Planning documents link to canonical domain/component documents when discussing requirements.
- Avoid duplicate metric formulas, sync rules, CSV header lists, and sample totals.
- Preserve dates only for plans and decision history; canonical domain/component filenames are undated.

## Verification

The reorganization is accepted when:

- `docs/README.md` links to every canonical document.
- Every relative Markdown link under `docs/` resolves to an existing file or heading.
- No legacy generator-specific file or directory remains under `docs/`.
- No tracked document contains broken references to the old paths.
- The seven top-level documentation areas exist and match their stated responsibilities.
- Metric formulas, synchronization rules, CSV header lists, and reference totals each have one canonical source.
- The two implementation plans retain all task steps and acceptance criteria after their moves.
- The original CSV files, account identifiers, and credentials are absent from tracked documentation.
