# Data Quality and Financial Precision

Status: Current

## Time rules

- Store source instants in UTC.
- Default dashboard display to `Asia/Seoul`.
- Convert an exit instant to the selected display timezone for analytical date grouping.
- Use Tradovate source trade date for authoritative synchronization range membership.
- Never use timestamp alone as a source identity.

Changing display timezone may move a record between analytical calendar dates but cannot change which source-date import owns the record.

## Decimal rules

- Store price, quantity, PnL, and commission as PostgreSQL `numeric(24,8)` or lossless decimal strings.
- Use Decimal.js for TypeScript financial arithmetic.
- Never use JavaScript floating-point arithmetic for financial results.
- Preserve eight-decimal calculation/storage precision.
- Format currency to two decimals only at UI and export boundaries.
- Parse accounting negatives such as `$(160.00)` as negative values.

Commission allocation must reconcile exactly to source Fill commission. A deterministic remainder rule prevents rounding drift and nondeterministic imports.

## Lineage

Each import and row carries:

- SHA-256 file hash or normalized source-row hash
- Source file role and row number
- First and latest import ID
- Updated timestamp
- Active/inactive state
- Superseding import ID when inactive
- Correlation ID for operational diagnostics

This lineage supports duplicate detection, changed-row updates, soft inactivation, reactivation, and audit reproduction.

## Blocking errors

Blocking errors prevent confirmation:

- Missing paired file or mandatory header
- Invalid encoding, timestamp, decimal, action, or identifier
- No detected account without a valid manual fallback
- Multiple detected accounts
- Prop/account mapping conflict
- Missing referenced Fill
- Linked-quantity mismatch
- Confirmed range that does not cover every imported row

## Warnings

Warnings preserve valid import data while drawing attention to quality:

- Extra unmatched Fill
- Missing optional duration
- Unfamiliar optional column
- Exact duplicate file pair

Warnings, errors, and success totals are persisted in import audit history. The parser reports source location without returning raw CSV content.

Source format details are canonical in [Tradovate CSV Schema](../reference/tradovate-csv-schema.md).

