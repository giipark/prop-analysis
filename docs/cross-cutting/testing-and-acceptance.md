# Testing and Acceptance

Status: Current

## Test layers

### Unit

- Performance and Fills parsing
- Accounting negatives and UTC normalization
- Source-row hashing
- Commission allocation and remainder reconciliation
- Metric formulas, drawdown, streaks, time buckets, and zero denominators
- Filter normalization and URL round trips
- Spreadsheet formula escaping

### PostgreSQL integration

- Unique source identities and account mapping
- Every outcome defined by [Import Synchronization](../domains/import-synchronization.md)
- Exact duplicate no-op
- Out-of-range preservation
- Transaction rollback on linkage or allocation failure
- Portfolio aggregations and grouped-total reconciliation
- Stable record pagination

### Route and authorization

- Unauthenticated page, upload, file, export, and confirmation rejection
- Preview is non-mutating
- Server-side reparse at confirmation
- File, row, range, and export limits
- Safe stable errors without source bodies

### End to end

- Administrator login and logout
- Paired upload preview and confirmation
- Duplicate re-upload
- Corrected-range inactivation/reactivation
- Firm/account multi-select dashboard filters
- Import and record detail
- Filtered CSV export

## Reference verification

The supplied external Performance/Fills pair is parsed without copying it into Git. The verifier must match every value in the [Sample Data Baseline](../reference/sample-data-baseline.md), including source counts, contracts, financial reconciliation, outcomes, and zero linkage mismatches.

## Documentation acceptance

- All local Markdown links resolve.
- Documentation contains no tracked credentials, account identifiers, original CSV bodies, or user-specific absolute paths.
- Canonical formulas, synchronization rules, schema headers, and baseline totals are not duplicated across responsibility boundaries.

## Release gate

Before declaring the Admin MVP complete, unit, integration, route, end-to-end, typecheck, lint, production build, reference verification, and security invariant checks must all exit successfully in the same final verification run.
