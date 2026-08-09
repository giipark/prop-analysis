# Security and Privacy

Status: Current

## Absolute no-trading boundary

The Prop Analysis product is read-only analytics software. It must not:

- Collect or store Tradovate ID/password credentials
- Authenticate to Tradovate for normal ingestion
- Place, modify, cancel, or liquidate orders
- Modify positions, balances, risk settings, or account configuration
- Present a UI action that could execute a trade

Manual CSV upload is the accepted ingestion method. Any future API collection requires formal support, explicit authorization, and a separate reviewed decision.

## Administrator access

- The MVP supports one administrator.
- Public registration is disabled.
- Passwords are stored only as strong salted hashes.
- Sessions use HTTP-only, same-site cookies; production cookies are Secure and require HTTPS.
- Every page, API, export, and file route except login and health validates the server-side session.
- A proxy-level cookie check may optimize redirects but never replaces route/page authorization.

## Private files

- Uploaded files never enter `public/`.
- Storage keys are randomized and do not use source filenames.
- Production storage is private and encrypted at rest.
- Downloads pass through an authenticated server route.
- Original CSV bodies and account identifiers are not written to logs or tracked documentation.
- Retention and deletion follow the operational policy once implemented.

## Input and output controls

- Bound file count, bytes, parsed rows, and export rows.
- Treat CSV cells as data, never executable content.
- Prefix spreadsheet formula-like export values beginning with `=`, `+`, `-`, or `@` using a single quote.
- Parameterize database queries.
- Validate identifiers, dates, decimals, sort keys, and filter values at server boundaries.
- Return stable safe error codes; never return stack traces to the browser.

## Secret and logging policy

- Secrets exist only in ignored environment files or deployment secret storage.
- Logs exclude passwords, session values, database credentials, file bodies, authentication responses, and access tokens.
- Account identifiers are masked in broad diagnostics and shown in the authenticated UI only where required.
- Every server failure receives a correlation ID; detailed diagnostics remain server-side.

The historical Probe's stricter network allowlist is documented in [Tradovate Read-Only Probe](../components/tradovate-readonly-probe.md).

