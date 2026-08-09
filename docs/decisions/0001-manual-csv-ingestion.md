# 0001. Use Paired Manual CSV Ingestion

- Status: Accepted
- Date: 2026-08-10
- Supersedes: None
- Superseded by: None

## Context

Prop-firm Tradovate simulation credentials do not by themselves provide supported API access. The account owner can manually export Performance and Fills CSV files from Tradovate.

## Decision

The MVP ingests one `Performance.csv` and one `Fills.csv` together for one prop account and one complete confirmed date range. It does not collect Tradovate credentials or call trading APIs.

## Consequences

- Imports are administrator-initiated rather than automatic.
- Cross-file Fill linkage provides stronger validation and commission reconciliation than Performance alone.
- Re-upload must synchronize an authoritative range instead of appending duplicates.
- Automated collection may be added only through a formally supported and authorized interface.

