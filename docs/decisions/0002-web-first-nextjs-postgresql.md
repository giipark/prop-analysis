# 0002. Start with a Deployable Web Architecture

- Status: Accepted
- Date: 2026-08-10
- Supersedes: None
- Superseded by: None

## Context

The first administrator will develop and verify the product on localhost, but the intended destination is a private web service. Starting with a local-only database and desktop architecture would create an avoidable migration before deployment.

## Decision

Build one TypeScript web application with Next.js App Router and PostgreSQL from the beginning. Use Drizzle for versioned schema migrations, Better Auth for the administrator session, private local file storage during development, and an interchangeable S3-compatible production storage adapter.

## Consequences

- Local and production use the same domain and database model.
- Development requires local PostgreSQL, normally through Docker Compose.
- Authentication is part of the MVP even with one administrator.
- Deployment changes configuration and infrastructure rather than rewriting analytics or ingestion logic.

