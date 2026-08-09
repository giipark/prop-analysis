# Import Synchronization

Status: Current

This document owns the business rules for importing a complete Tradovate date range. Source identities are defined in [Prop Trading Data](prop-trading-data.md), and CSV fields are defined in the [Tradovate CSV schema](../reference/tradovate-csv-schema.md).

## Import unit

One import contains:

- One selected prop firm
- One prop account
- One `Performance.csv`
- One `Fills.csv`
- One complete, confirmed source-date range

Both files are mandatory. The system detects the account from Fills. If detection returns exactly one account, that account is used. If detection fails, the administrator may enter one account ID manually. If the file contains multiple accounts, the MVP rejects the upload and requires separate exports.

## Preview is non-mutating

Uploading files creates a preview and audit record but does not change active trading data. Preview processing:

1. Validates file roles, size, encoding, headers, and rows.
2. Parses exact decimals, timestamps, actions, and accounting negatives.
3. Detects the account and checks firm/account mapping.
4. Verifies every Performance Fill reference and linked quantity.
5. Calculates account, proposed range, row counts, change estimates, Gross PnL, allocated commission, total Fill commission, and realized Net PnL.
6. Reports blocking errors and non-blocking warnings.

Missing referenced Fills, quantity mismatches, multiple accounts, mapping conflicts, invalid timestamps or decimals, and invalid ranges are blocking errors. Extra unmatched Fills and missing optional duration are warnings; extra Fills are retained for audit and data-quality reporting.

## Authoritative range confirmation

The file pair does not reliably encode the original Tradovate export boundaries. The preview proposes the minimum and maximum source trade dates, but the administrator must confirm or correct the authoritative start and end dates.

The confirmed range must cover every imported row. Range membership uses source trade date, independent of dashboard display timezone:

- A Fill uses its own `_tradeDate`.
- A Performance record uses its linked exit Fill's source trade date.

Only the selected prop account and confirmed range may change. Rows outside that scope remain untouched.

## Synchronization outcomes

For every source key inside scope:

- **INSERT**: key does not exist.
- **UPDATE**: key exists and normalized source hash changed.
- **SKIP**: key exists and normalized source hash is identical.
- **REACTIVATE**: key exists inactive and appears again.
- **SOFT INACTIVATE**: active key exists in the confirmed range but is absent from the new complete file pair.

Soft inactive rows remain in audit history and are excluded from normal analytics. Reappearing keys are reactivated rather than inserted again.

## Duplicate imports

Each file is hashed with SHA-256. Repeating the same ordered Performance/Fills hash pair for the same prop account produces a duplicate no-op result linked to the original successful import. It never changes active data.

## Transaction boundary

Confirmation reparses immutable stored files on the server and does not trust preview rows returned by the browser.

One PostgreSQL transaction performs:

1. Import and account locking
2. Server-side validation
3. Fill and Performance INSERT/UPDATE/SKIP/REACTIVATE operations
4. In-scope SOFT INACTIVATE operations
5. Performance-to-Fill link replacement where required
6. Commission-allocation reconciliation
7. Import totals and success status

Any failure rolls back all analytical changes. A separate audit update records the safe failure code and correlation ID. A failed import cannot leave a partially updated portfolio.

## Result and audit

Successful and duplicate results report account, authoritative range, inserted, updated, unchanged, inactivated, and reactivated counts by source type; financial totals; warnings; file hashes; row counts; start/completion timestamps; and duplicate origin where applicable.

The original files remain private and are governed by [Security and Privacy](../cross-cutting/security-and-privacy.md).

