# Tradovate Prop Trading Analytics Admin — Design Specification

## 1. Purpose

Build a private web administration application that imports manually exported Tradovate `Performance.csv` and `Fills.csv` files, synchronizes account data without duplication, and provides portfolio-level trading statistics and charts.

The application is developed and verified on `localhost`, but it uses a deployment-ready web architecture from the beginning. The MVP supports one administrator. Multi-user permissions and automatic data collection are later extensions.

This system is analytics-only. It must not accept Tradovate credentials, call trading endpoints, place orders, modify positions, or provide any execution control.

## 2. Confirmed Scope

### 2.1 Supported prop firms

The initial prop-firm list is fixed to:

1. APEX
2. 라이프업
3. Lucid
4. Tradeify
5. TPT
6. Legends Trading
7. Tradeday

All seven use the same Tradovate export parser. The prop firm is stored as account metadata and an analysis dimension; it does not select a firm-specific parser.

### 2.2 Upload unit

Each import represents one prop account and one complete exported date range. Both files are mandatory:

- `Performance.csv`
- `Fills.csv`

The account is detected from `Fills.csv` using the Tradovate account fields. If exactly one account is present, the application selects or creates that prop account automatically. If no account can be detected, the administrator may enter it manually. If multiple accounts are detected, the MVP rejects the import and instructs the administrator to export and upload each account separately.

### 2.3 MVP boundaries

The MVP includes upload, synchronization, account management, filters, statistics, charts, import history, trade-record details, export, authentication, and deployment-ready configuration.

The following are excluded from the MVP:

- Tradovate API authentication or automated collection
- Any order, position, or account mutation
- Automatically splitting one file containing multiple accounts
- Multiple application users and role-based permissions
- Custom dashboard layout and arbitrary chart builders
- Email, cloud-drive, or watched-folder ingestion
- Prop-rule compliance calculations

## 3. Architecture

### 3.1 Application structure

Use a single full-stack TypeScript web application:

- Next.js App Router for pages, server actions/routes, and server rendering
- PostgreSQL as the database in local development and production
- Drizzle ORM and versioned SQL migrations for schema management
- Zod schemas at file, request, and domain boundaries
- A streaming-capable CSV parser so files are not loaded into browser memory as unvalidated objects
- A React charting library behind small chart components rather than exposing library-specific data structures to domain code

Local development runs the web application on `localhost` and PostgreSQL in a local container. Production changes configuration and infrastructure, not domain logic.

### 3.2 Module boundaries

The codebase is divided into modules with explicit responsibilities:

- **Authentication:** administrator identity, password verification, and sessions
- **Upload:** file reception, temporary storage, file limits, and preview lifecycle
- **Tradovate parser:** CSV header validation and source-value normalization
- **Import validator:** account, range, fill-link, quantity, and cross-file checks
- **Synchronization:** transactional insert/update/skip/inactivate/reactivate behavior
- **Portfolio query:** filters and database aggregations
- **Analytics:** derived metrics with shared definitions
- **Dashboard:** presentation-only widgets consuming portfolio query results
- **Account management:** prop-firm/account aliases and lifecycle state
- **Audit:** import files, hashes, results, warnings, failures, and data lineage

Parser and analytics modules contain no UI or storage assumptions. Synchronization uses repository interfaces so it can be tested independently of route handlers.

### 3.3 File storage

Original CSV files are retained for audit and reproducibility.

- Local development uses a private configured storage directory outside the public web root.
- Production uses a private S3-compatible object store.
- The database stores object references, hashes, sizes, source names, and import ownership.
- Files are served only through authenticated server routes; direct public object URLs are prohibited.
- Raw uploaded filenames are display metadata only and never become storage paths.

The storage interface keeps local and production backends interchangeable.

## 4. Data Model

### 4.1 Reference and identity tables

**`prop_firms`**

- Stable internal ID
- Stable code and display name
- Active flag

**`prop_accounts`**

- Internal ID
- Prop-firm ID
- Tradovate external account ID
- Source account label
- Administrator-defined alias
- Status: active or closed
- Created and updated timestamps

The pair `(prop_firm_id, external_account_id)` is unique. If an existing Tradovate account ID is uploaded under another prop firm, the import is blocked as a mapping conflict and requires explicit correction in account management.

### 4.2 Import audit tables

**`imports`** records:

- Prop account
- Authoritative start and end dates
- Display timezone used during preview
- Status: previewed, processing, succeeded, failed, or duplicate
- Counts for inserted, updated, unchanged, inactivated, reactivated, warnings, and errors
- Gross PnL, allocated commission, total fill commission, and net PnL preview totals
- Started, completed, and failed timestamps
- Administrator identity
- Failure code and safe failure message

**`import_files`** records each file's type, original name, byte size, SHA-256 hash, storage reference, detected headers, and row count.

The ordered pair of file hashes is used to recognize an exact repeated upload for the same prop account. An exact duplicate produces a no-op import result and links to the original successful import.

### 4.3 Source data tables

**`fills`** stores normalized fields required from Tradovate Fills, including:

- Prop account ID and source Fill ID
- Order and contract identifiers when present
- Canonical UTC timestamp
- Tradovate trade date
- Buy/sell action
- Quantity and price as exact decimals
- Symbol/product fields
- Commission as an exact decimal
- Source-row hash
- First and last import IDs
- Active flag and superseding import ID
- Created and updated timestamps

Its unique source key is `(prop_account_id, fill_id)`.

**`performance_records`** stores:

- Prop account ID
- Buy and sell Fill IDs
- Symbol and tick metadata
- Round-trip quantity
- Buy and sell prices
- Gross PnL as an exact decimal
- Bought and sold UTC timestamps
- Duration in milliseconds when present
- Derived direction: long or short
- Derived entry and exit timestamps
- Source trade date derived from the linked exit Fill
- Source-row hash
- First and last import IDs
- Active flag and superseding import ID
- Created and updated timestamps

Its unique source key is `(prop_account_id, buy_fill_id, sell_fill_id)`.

The importer must parse accounting negatives such as `$(160.00)` as `-160.00`. Currency, price, quantity, and commission values are never stored as floating-point numbers.

### 4.4 Performance-to-fill linkage

`performance_fill_links` connects performance records to their buy and sell fills. It records link role, matched quantity, and allocated commission.

Because one fill may participate in more than one Performance row, fill commission is allocated among linked performance rows in proportion to matched quantity. Any decimal rounding remainder is assigned deterministically to the final link so the allocations sum exactly to the source fill commission. This prevents commission from being double-counted.

The product distinguishes:

- **Performance records:** rows exported by Tradovate Performance
- **Round-trip contracts:** sum of Performance quantities
- **Strategy-level trades:** not claimed in the MVP because scale-in/scale-out grouping cannot be inferred reliably from these two exports alone

The UI uses “매매 기록” and “왕복 계약 수” rather than presenting Performance row count as a definitive strategy trade count.

## 5. Import and Synchronization Flow

### 5.1 Preview

1. Administrator selects one of the seven prop firms.
2. Administrator uploads one Performance file and one Fills file.
3. The server validates extension, size, encoding, headers, and parsable rows.
4. The parser normalizes timestamps, decimals, actions, symbols, and accounting-style negatives.
5. The validator detects exactly one account from Fills and checks its prop-firm mapping.
6. The validator verifies every Performance Fill reference exists and linked quantities are consistent.
7. Extra Fills not used by a Performance row are retained and shown as a data-quality warning; missing referenced fills or inconsistent linked quantities are blocking errors.
8. The server proposes the minimum and maximum source trade dates as the import range.
9. The preview shows account, range, row counts, new/changed/missing estimates, Gross PnL, allocated commission, total fill commission, Net PnL, warnings, and blocking errors.

Tradovate CSV rows do not reliably encode the originally selected export boundaries. Therefore, the administrator must confirm or correct the authoritative start and end dates before synchronization. The confirmed range must cover every row in both files. This makes it possible to remove stale data even when the replacement export contains no row on a boundary date.

### 5.2 Authoritative range synchronization

On confirmation, the new file pair becomes the authoritative dataset for that prop account inside the confirmed date range.

For each source-keyed row:

- Missing in database: **INSERT**
- Present with a different source-row hash: **UPDATE**
- Present with an identical hash: **SKIP**
- Previously inactive but present again: **REACTIVATE**
- Active in the confirmed range but absent from the new files: **SOFT INACTIVATE**

Synchronization range membership uses the original Fills `tradeDate`: a Fill uses its own source trade date, and a Performance record uses the source trade date of its linked exit Fill. This rule is independent of the dashboard display timezone. Rows outside the confirmed account and source-date range are untouched. Time is not a unique key.

Synchronization, linkage, commission allocation, and aggregate validation run in one database transaction. Any failure rolls back all analytical data changes. The import audit record is then marked failed outside the rolled-back transaction, with a safe diagnostic message. A failed or duplicate upload never partially changes active portfolio data.

Soft-inactivated rows remain available to the audit system but are excluded from default analytics. Reappearing rows are reactivated rather than duplicated.

### 5.3 Result page

After processing, the result page reports:

- Inserted, updated, unchanged, inactivated, and reactivated rows by file type
- Blocking errors and non-blocking warnings
- Imported account and authoritative range
- Gross PnL, allocated commission, total fill commission, and realized Net PnL
- Exact duplicate status when applicable
- Link to the import-history detail

## 6. Analytics Definitions

All default portfolio metrics use active performance records whose **exit timestamp**, converted into the selected display timezone, falls inside the filter range. The default display timezone is `Asia/Seoul`; source timestamps remain stored in UTC.

Realized Net PnL is `Gross PnL - allocated commissions for linked fills`. Total fill commission, including unmatched fills, is separately available as a data-quality and cost metric.

### 6.1 KPI metrics

- Gross PnL
- Allocated commission
- Realized Net PnL
- Round-trip contracts
- Performance-record count
- Win, loss, and break-even counts and rates
- Mean and median PnL
- Average win and average loss
- Profit factor
- Payoff ratio
- Expectancy per record
- PnL per round-trip contract
- Best and worst record
- Maximum closed-equity drawdown
- Maximum win and loss streaks
- Profitable and losing days
- Average and median daily PnL
- Best and worst day
- Best-day share of total profit

Profit factor is gross winning PnL divided by the absolute gross losing PnL. Payoff ratio is average win divided by the absolute average loss. Metrics with a zero denominator return an explicit unavailable value, never infinity or zero by accident.

### 6.2 Analysis dimensions

The query layer supports grouping and comparison by:

- Long/short direction
- Symbol/product
- Quantity bucket
- Holding-duration bucket
- Entry time of day
- Exit date and weekday
- Day, week, and month
- Prop firm
- Individual account
- Selected multiple accounts
- Selected multiple prop firms

### 6.3 Portfolio filters

The global filter bar supports:

- Calendar month or custom date range
- One, many, or all prop firms
- One, many, or all accounts, constrained by selected prop firms
- Symbol
- Long/short
- Win/loss/break-even
- Quantity range
- Reset
- Named filter presets stored for the administrator

Every KPI, chart, ranking, and detail table on a page uses the same normalized filter object. Filter state is reflected in the URL so a view can be bookmarked and refreshed.

## 7. Pages and User Experience

### 7.1 Main dashboard

The desktop-first dashboard contains:

- KPI cards for Net PnL, Gross PnL, win rate, profit factor, contracts, and maximum drawdown
- Cumulative realized Net PnL line chart
- Daily PnL bar chart
- PnL distribution histogram
- PnL by entry time of day
- Long/short comparison
- Symbol breakdown
- Prop-firm and account rankings
- Recent imports and data-health warnings

Charts share consistent positive, negative, and neutral colors. Tooltips show exact values and the current Gross/Net mode. Empty selections show an explanatory empty state rather than a zeroed chart.

### 7.2 CSV upload

The upload page provides:

- Prop-firm select box
- Separate required drop zones for Performance and Fills
- File-validation progress
- Automatically detected account and range
- Authoritative-range confirmation
- Cross-file validation summary
- Financial preview and synchronization estimates
- Final confirmation action

Upload and final synchronization are two distinct steps; selecting files alone never changes portfolio data.

### 7.3 Import history

The history page lists status, date, prop firm, account, authoritative range, file hashes, row counts, result counts, totals, warnings, and failure reason. Detail pages expose file metadata and data-lineage information without displaying secrets.

### 7.4 Accounts

The account page supports lists grouped by prop firm, aliases, active/closed state, detail summaries, and mapping-conflict resolution. Closing an account hides it from default selectors but does not delete data.

### 7.5 Trade-record detail

The detail table includes exit date, symbol, direction, quantity, buy/sell prices, gross PnL, allocated commission, Net PnL, entry/exit time, duration, prop firm, and account. It supports server-side sort, search, filtering, pagination, Gross/Net display mode, fill-link inspection, inactive-row distinction in audit views, and CSV export of the current filtered result.

## 8. Error Handling and Data Quality

Blocking validation errors include missing files, wrong file type, missing mandatory headers, invalid decimals or timestamps, zero detected accounts without manual fallback, multiple detected accounts, account-to-prop conflict, missing referenced Fill IDs, inconsistent linked quantities, and a confirmed range that does not cover every imported row.

Non-blocking warnings include extra unmatched fills, missing optional duration, unfamiliar optional columns, and exact duplicate uploads.

The UI reports row numbers and field names for source-data errors while avoiding raw stack traces. Server logs include correlation IDs and detailed diagnostics. Database errors, file-storage errors, and parser errors map to stable application error codes.

## 9. Security and Privacy

- One administrator account is created through a controlled setup command or deployment secret.
- Passwords are stored only as strong salted hashes.
- Sessions use secure, HTTP-only, same-site cookies; production requires HTTPS.
- All application pages and file routes except the login and health endpoints require authentication.
- Upload size, file count, headers, and parsed row count are bounded.
- CSV cells are treated as data; exported cells beginning with spreadsheet formula prefixes are escaped.
- Original files are private, use randomized storage keys, and are never placed under a public directory.
- Database queries are parameterized through the query layer.
- Logs do not contain CSV bodies, passwords, session values, or database credentials.
- No Tradovate ID/password is collected or stored.
- No API route or UI action capable of trading is included.

## 10. Performance Strategy

The MVP calculates analytics with indexed PostgreSQL queries and reusable database views. Indexes cover active rows, prop account, exit timestamp, prop firm through account, symbol, direction, and import lineage. The application uses server-side pagination for details and returns chart-sized aggregated datasets.

Precomputed aggregate tables are not introduced initially. If measured query latency becomes unacceptable at larger scale, the query interface permits materialized aggregates without changing dashboard components.

## 11. Testing and Acceptance

### 11.1 Automated tests

- Parser unit tests for both supplied CSV shapes, encodings, timestamps, and accounting negatives
- Metric unit tests for wins/losses, profit factor, drawdown, streaks, time buckets, and zero-denominator cases
- Commission-allocation tests proving source commission equals allocated commission exactly
- Import-validation tests for account count, headers, fill references, quantities, ranges, and warnings
- Repository integration tests against PostgreSQL
- Synchronization tests for insert, update, skip, inactivate, reactivate, duplicate upload, and transaction rollback
- Authentication and authorization route tests
- End-to-end tests for upload preview, confirmation, dashboard filtering, history, and filtered export

### 11.2 Reference dataset acceptance

Using the supplied August sample pair, the system must reproduce:

- 160 Performance records
- 226 Fill rows
- 274 round-trip contracts
- Gross PnL of `$2,674.00`
- Total fill commission of `$313.80`
- Realized Net PnL of `$2,360.20`
- 104 wins, 54 losses, and 2 break-even records
- 65.00% win rate
- 0 missing Performance-to-Fill references
- 0 linked-quantity mismatches

Re-uploading the same pair must be a no-op. Uploading a corrected complete range must update changed rows, add new rows, soft-inactivate missing rows only inside that range, and leave all other dates untouched.

## 12. Delivery Stages

The implementation plan will divide work into independently verifiable stages:

1. Web application, PostgreSQL, migrations, authentication, and local development environment
2. Domain schema, Tradovate parser, and reference dataset tests
3. Upload preview and cross-file validation
4. Authoritative range synchronization and import audit
5. Shared portfolio filters and analytics query layer
6. Main dashboard and charts
7. Account management, import history, and trade-record detail/export
8. Security, end-to-end tests, operational documentation, and deployment configuration

## 13. Phase 2 and Later Extensions

Phase 2 may add widget chart-type selection, metric/grouping selection, resizing, reordering, saved dashboard layouts, rolling 7/30-day analysis, overtrading indicators, post-loss behavior, drawdown recovery, account correlation, concentration, consistency, and prop-rule progress.

Later work may add multi-account file splitting, watched folders, email/cloud-drive ingestion, reminders, multiple users and roles, mobile-specific layouts, additional platform adapters, and API collection only where formally supported and authorized.
