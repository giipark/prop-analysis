# Runtime, Deployment, and Recovery

Status: Planned

This document describes the approved operating model. Commands become Current only after the corresponding implementation task passes its tests and clean-clone verification.

## Local topology

- Next.js application on localhost port 3000
- PostgreSQL 17 through Docker Compose on localhost port 5432
- Separate application and test databases
- Private upload directory outside the public web root
- Ignored local environment file containing database URL, authentication secret, base URL, and storage configuration

The intended local sequence is dependency installation, PostgreSQL startup, migrations, masked administrator bootstrap, then development server startup. The implementation README will contain exact executable commands after Task 1 and authentication work exist.

## Database migrations

- Drizzle TypeScript schema is the code-side source of truth.
- Generated SQL migrations are reviewed and tracked.
- Deployment applies migrations before the new application image receives traffic.
- Production does not use schema push commands.
- A migration is never silently reversed during application rollback.

## Administrator bootstrap

The controlled setup command creates the first and only MVP administrator. It accepts email/name arguments and reads the password through a masked prompt so the password does not enter shell history or logs. The command refuses to create a second administrator.

## Storage

- Local development uses a configured private filesystem directory.
- Production uses a private S3-compatible bucket with encryption at rest.
- Database rows store randomized object key, file type, source display name, size, hash, and import ownership.
- Object access goes through authenticated application routes.

## Deployment

The production image contains the Next.js server and tracked migrations. Deployment supplies secrets, PostgreSQL URL, private storage configuration, base URL, and HTTPS termination. Health checks distinguish application process health from database readiness.

Structured logs contain timestamp, level, stable error code, correlation ID, route, and safe context. They exclude CSV bodies, credentials, tokens, sessions, and database secrets.

## Backup and restore

Back up both:

- PostgreSQL using a consistent `pg_dump` process
- Private object storage with bucket versioning or a separate protected copy

Restore into a new database and private storage target, apply required migrations, run integrity/reference checks, then cut application configuration over. Do not overwrite the only existing production copy during a restore test.

## Rollback

Application rollback selects the previous known-good image while retaining already-applied backward-compatible migrations. If a schema change cannot support rollback, deployment stops until an explicit forward-fix or compatible expand/contract migration exists.

## Data retention

Import audit rows, normalized source rows, and original files require a documented retention period before automated deletion is introduced. Soft inactive rows remain until that policy explicitly allows archival. Deletion must be scoped by resolved object key and database identity, never by broad directory patterns.

Security requirements are canonical in [Security and Privacy](../cross-cutting/security-and-privacy.md).

