# Tradovate Read-Only Probe

Status: Historical

## Purpose

The Probe was a one-shot diagnostic experiment to determine whether Apex Tradovate simulation ID/password credentials alone could authenticate to the official demo API and expose account, balance, position, order, and Fill data.

It is not the Admin ingestion path. The product uses paired manual CSV ingestion as recorded in [ADR 0001](../decisions/0001-manual-csv-ingestion.md).

## Safety boundary

The Probe used a deny-by-default HTTP policy:

- Exact base: `https://demo.tradovateapi.com/v1`
- At most one authentication POST to `/auth/accesstokenrequest`
- After authentication, only an explicit allowlist of GET endpoints
- No redirects
- No automatic authentication retry
- No production/live host
- No WebSocket connection
- No order, modification, cancellation, liquidation, or position-changing endpoint

The request guard blocked any unlisted method/path before network access. Shared permanent safety rules are in [Security and Privacy](../cross-cutting/security-and-privacy.md).

## Components

- Local ignored credential loader
- Central read-only request guard
- Non-retrying Tradovate client
- One-shot diagnostic runner
- Result sanitizer that masks account identity and removes secrets and raw response bodies
- CLI that prints endpoint success, counts, and safe error categories

## Historical execution result

After resolving local TLS interception, the official demo authentication request reached Tradovate but returned an API error for the Apex simulation credentials. The experiment supported the conclusion that prop ID/password credentials alone are not a supported ingestion mechanism and that formal API access is separate.

The Probe branch is retained as historical evidence and remains separate from the Admin application. No credentials, access tokens, or account identifiers belong in this document.

## Acceptance conditions

- The allowlist permits only the exact authentication request and intended GET endpoints.
- Trading-related and arbitrary POST requests fail before network access.
- Authentication occurs no more than once per process.
- Production hosts and redirects are rejected.
- Logs and results contain no password, token, raw authentication body, or unmasked account identity.
- Failure terminates safely without retrying.

The broader test philosophy is defined in [Testing and Acceptance](../cross-cutting/testing-and-acceptance.md).

