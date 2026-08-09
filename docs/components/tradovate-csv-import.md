# Tradovate CSV Import

Status: Planned

## Responsibility

This component receives, privately stages, parses, validates, previews, and confirms one paired Tradovate export. It orchestrates the canonical [Import Synchronization](../domains/import-synchronization.md) rules but does not redefine them.

The source format is documented in [Tradovate CSV Schema](../reference/tradovate-csv-schema.md).

## Input contract

The preview route accepts authenticated multipart form data containing:

- One supported prop-firm ID
- One file assigned to Performance
- One file assigned to Fills
- A manual account ID only when automatic detection fails

Each file is limited to 25 MiB and 500,000 parsed rows. Filenames are display metadata and never become object paths.

## Private staging

The server creates randomized object keys, hashes bytes with SHA-256 while storing, and records file type, original name, size, hash, object reference, headers, and row count. Local objects remain outside the public web root. Production objects use private S3-compatible storage.

Preview objects expire after 30 minutes unless confirmed or retained by an audit policy. Files are accessible only through authenticated server routes.

## Preview pipeline

1. Authenticate the administrator.
2. Enforce one file per logical role and input limits.
3. Store immutable private objects and file hashes.
4. Parse source files on the server.
5. Detect account and proposed source-date range.
6. Validate firm/account mapping, Fill references, quantities, and values.
7. Allocate linked Fill commission deterministically.
8. Calculate change estimates and financial preview.
9. Persist a `PREVIEWED` or `FAILED` import audit record.
10. Return an opaque import ID plus safe preview DTO.

Selecting files never changes active portfolio data.

## Confirmation pipeline

Confirmation accepts the opaque import ID, confirmed start/end dates, and display timezone. The server reopens and reparses staged files; it never trusts parsed rows returned by the browser.

The service rejects expired, already-processing, already-successful, incomplete, or out-of-range confirmation. An exact file-pair duplicate becomes a no-op. A valid request executes the domain synchronization transaction and returns its result counts and totals.

## Errors and warnings

Stable blocking error codes cover missing files, file limits, encoding, headers, invalid values, multiple accounts, mapping conflict, missing Fill reference, quantity mismatch, and invalid confirmed range.

Warnings cover unmatched extra Fills, missing optional duration, unfamiliar optional columns, and exact duplicate input. Source errors identify file role, row number, and field without returning stack traces or CSV bodies.

Shared classifications and correlation rules are defined in [Data Quality and Financial Precision](../cross-cutting/data-quality-and-financial-precision.md).

## UI states

The upload page has explicit Empty, Uploading, Validating, Preview accepted, Preview blocked, Confirming, Succeeded, Duplicate, and Failed states. Confirmation is disabled until preview is accepted and is disabled again while a request is in flight.

