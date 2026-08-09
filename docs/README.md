# Prop Analysis Documentation

This README is the canonical entry point for project documentation. Product rules, system components, shared constraints, operations, decisions, references, and time-bound plans are separated so each fact has one source of truth.

## Current project state

- **Prop Analytics Admin:** Current. MVP 구현과 자동화 검증, 배포 하드닝이 완료되었습니다.
- **Manual CSV ingestion:** Accepted. One Performance/Fills pair represents one account and one complete confirmed date range.
- **Tradovate Read-Only Probe:** Historical. The experiment is retained as evidence and is not the Admin ingestion path.
- **Python/Pandas analysis:** Accepted for Phase 2 advanced analysis, not the MVP ingestion or transactional source of truth.

## Recommended reading order

1. Read accepted choices and source terminology in [Decisions](#decisions) and [Reference](#reference).
2. Read stable business behavior in [Domains](#domains).
3. Read application and ingestion boundaries in [Components](#components).
4. Read rules shared by every component in [Cross-cutting](#cross-cutting).
5. Read the intended runtime model in [Operations](#operations).
6. Use [Planning](#planning) only for execution order and historical context.

## Directory responsibilities

| Directory | Responsibility |
| --- | --- |
| `domains/` | Framework-independent business concepts, identities, synchronization, metrics, filters, and aggregation rules. |
| `components/` | System parts, their inputs/outputs, dependencies, UI behavior, and failure boundaries. |
| `cross-cutting/` | Security, privacy, time, financial precision, data quality, lineage, and testing rules shared across components. |
| `operations/` | Local runtime, deployment, migration, storage, backup, restore, health, and rollback procedures. |
| `decisions/` | Accepted architecture decisions and their consequences. |
| `reference/` | Lookup material such as terminology, exact source headers, and non-sensitive acceptance values. |
| `planning/` | Dated implementation plans and documentation migration records. |

## Domains

| Status | Document | Owns |
| --- | --- | --- |
| Current | [Prop Trading Data](domains/prop-trading-data.md) | Firm/account identity, Fills, Performance records, linkage, and counting. |
| Current | [Import Synchronization](domains/import-synchronization.md) | Preview, authoritative range, insert/update/skip/inactivate/reactivate, duplicate, and rollback behavior. |
| Current | [Analytics Metrics](domains/analytics-metrics.md) | PnL, outcomes, risk, daily metrics, filters, and grouping definitions. |

## Components

| Status | Document | Owns |
| --- | --- | --- |
| Current | [Prop Analytics Admin](components/prop-analytics-admin.md) | Web architecture, MVP scope, pages, dashboard, account/history/detail UX, and Phase 2 boundary. |
| Current | [Tradovate CSV Import](components/tradovate-csv-import.md) | Private staging, parsing, validation, preview, confirmation, result, and upload UI states. |
| Historical | [Tradovate Read-Only Probe](components/tradovate-readonly-probe.md) | One-shot API-access experiment and deny-by-default network safety. |

## Cross-cutting

| Status | Document | Owns |
| --- | --- | --- |
| Current | [Security and Privacy](cross-cutting/security-and-privacy.md) | Administrator access, private files, safe inputs/outputs/logs, and absolute no-trading boundary. |
| Current | [Data Quality and Financial Precision](cross-cutting/data-quality-and-financial-precision.md) | UTC/source dates, exact decimals, lineage, errors, and warnings. |
| Current | [Testing and Acceptance](cross-cutting/testing-and-acceptance.md) | Unit/integration/route/E2E/reference/documentation/release gates. |

## Operations

| Status | Document | Owns |
| --- | --- | --- |
| Current | [Runtime, Deployment, and Recovery](operations/runtime-deployment-and-recovery.md) | Runtime architecture and operating policy. |
| Current | [Deployment](operations/deployment.md) | Image, migration, health, rollback, and production security procedure. |
| Current | [Backup and Restore](operations/backup-restore.md) | PostgreSQL/object backup, isolated restore, verification, and cutover. |

## Decisions

| Status | Document | Decision |
| --- | --- | --- |
| Current | [0001. Manual CSV Ingestion](decisions/0001-manual-csv-ingestion.md) | Use paired manual Tradovate exports instead of prop credentials/API access. |
| Current | [0002. Web-First Next.js/PostgreSQL](decisions/0002-web-first-nextjs-postgresql.md) | Build a deployable web architecture while developing on localhost. |
| Current | [0003. Python/Pandas for Phase 2](decisions/0003-python-pandas-for-phase-2.md) | Add Python for advanced analysis while keeping MVP ingestion transactional in the web app. |

## Reference

| Status | Document | Contains |
| --- | --- | --- |
| Current | [Glossary](reference/glossary.md) | Shared product and trading terminology. |
| Current | [Tradovate CSV Schema](reference/tradovate-csv-schema.md) | Exact Performance/Fills headers and parsing notes. |
| Current | [Sample Data Baseline](reference/sample-data-baseline.md) | Non-sensitive August acceptance counts and totals. |

## Planning

| Status | Document | Purpose |
| --- | --- | --- |
| Historical | [Tradovate Read-Only Probe Plan](planning/2026-08-09-tradovate-readonly-probe.md) | Preserved implementation and safety-audit steps for the historical Probe. |
| Current | [Documentation Architecture](planning/2026-08-10-documentation-architecture.md) | Approved documentation responsibilities and migration rules. |
| Current | [Documentation Reorganization Plan](planning/2026-08-10-documentation-reorganization-plan.md) | Executed steps for the current documentation reorganization. |
| Current | [Prop Analytics Admin Plan](planning/2026-08-10-prop-analytics-admin.md) | Executed MVP implementation sequence and acceptance gates. |

## Documentation rules

- Use lowercase kebab-case filenames except `README.md`.
- Use relative Markdown links inside `docs/`.
- Put each rule in one canonical document and link to it elsewhere.
- Do not store credentials, account identifiers, original CSV bodies, or user-specific absolute paths.
- Domain documents own business behavior; component documents own orchestration and UI; plans do not become the source of current behavior.
- Label unimplemented approved behavior as Planned and retained experiments as Historical.
- Accepted decision records are append-only; a new record supersedes an old decision.
- Run `node --preserve-symlinks-main scripts/check-doc-links.mjs` after adding, moving, or renaming documentation.

Allowed index status labels are Current, Planned, Historical, and Superseded.
