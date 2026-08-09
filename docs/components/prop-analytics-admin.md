# Prop Analytics Admin

Status: Planned

## Purpose

Prop Analytics Admin is a private web application that synchronizes manually exported Tradovate CSV data and presents filterable portfolio statistics, charts, import history, account management, and record-level inspection.

The application is analytics-only. It does not collect Tradovate credentials or expose trading controls. Shared safety rules are defined in [Security and Privacy](../cross-cutting/security-and-privacy.md).

## MVP scope

The MVP supports:

- One authenticated administrator
- The seven supported prop firms and any number of separately uploaded accounts
- Paired Performance/Fills preview and authoritative synchronization
- Account aliases and Active/Closed state
- Month/custom-range and multi-firm/account filters
- KPI, time-series, distribution, direction, symbol, time-of-day, and ranking views
- Import history, data-quality warnings, Performance record detail, Fill linkage, and filtered CSV export

Automatic API ingestion, multi-account file splitting, multiple users/roles, arbitrary dashboard layouts, and advanced Python analysis are outside the MVP.

## Architecture

The application is one TypeScript web service:

- Next.js App Router for server-rendered pages, interactive client islands, and route handlers
- PostgreSQL for source, audit, identity, preset, and analytical data
- Drizzle for database access and versioned SQL migrations
- Better Auth for the administrator session
- Recharts behind small chart adapters
- A private storage interface with local and S3-compatible implementations

The web UI, parser, validator, synchronization service, analytics query layer, and storage implementations remain separate modules. The accepted rationale is recorded in [ADR 0002](../decisions/0002-web-first-nextjs-postgresql.md).

## Pages

### Dashboard

The dashboard uses one normalized URL-backed filter for every widget. It includes:

- Net PnL, Gross PnL, win rate, profit factor, contracts, and maximum drawdown cards
- Cumulative realized PnL line
- Daily PnL bars
- PnL histogram
- Entry time-of-day analysis
- Long/Short comparison
- Symbol breakdown
- Prop-firm and account rankings
- Recent imports and data-health warnings

Metric formulas are canonical in [Analytics Metrics](../domains/analytics-metrics.md).

### Upload

The upload page selects a prop firm, requires Performance and Fills files, displays account/range detection and validation, and separates preview from final confirmation. Component behavior is documented in [Tradovate CSV Import](tradovate-csv-import.md).

### Accounts

Accounts are grouped by firm and support alias changes, Active/Closed state, detail summaries, and explicit mapping-conflict resolution. Closing never deletes data.

### Import history

History lists status, account, authoritative range, hashes, row and change counts, totals, warnings, failures, correlation ID, and duplicate origin. Detail views expose lineage without exposing private file content.

### Records

The server-paginated record table supports sort, search, filters, Gross/Net display, and CSV export. Detail includes symbol, direction, quantity, prices, PnL, allocated commission, timing, duration, account, and linked Fills.

## Shared behavior

- Trading identities and linkage: [Prop Trading Data](../domains/prop-trading-data.md)
- Complete-range replacement: [Import Synchronization](../domains/import-synchronization.md)
- Time and decimal rules: [Data Quality and Financial Precision](../cross-cutting/data-quality-and-financial-precision.md)
- Test gates: [Testing and Acceptance](../cross-cutting/testing-and-acceptance.md)
- Intended runtime: [Runtime, Deployment, and Recovery](../operations/runtime-deployment-and-recovery.md)

## Phase 2

Phase 2 may add custom widget type/layout, rolling analysis, account correlation, post-loss behavior, overtrading indicators, anomaly detection, drawdown recovery, consistency, and prop-rule progress. Advanced statistical workloads follow [ADR 0003](../decisions/0003-python-pandas-for-phase-2.md).

