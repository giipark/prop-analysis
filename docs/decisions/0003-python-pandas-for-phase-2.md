# 0003. Add Python and Pandas for Phase 2 Analysis

- Status: Accepted
- Date: 2026-08-10
- Supersedes: None
- Superseded by: None

## Context

MVP portfolio summaries and groupings are well suited to indexed PostgreSQL queries and TypeScript decimal calculations. Phase 2 is expected to add rolling analysis, account correlation, post-loss behavior, anomaly detection, drawdown recovery, and other data-science-heavy workflows.

## Decision

Keep MVP ingestion, synchronization, and core metrics in the Next.js/PostgreSQL application. Introduce a Python/Pandas analysis service or worker in Phase 2 for advanced statistical workloads. Recharts remains the browser visualization layer for results produced by either analytics path.

## Consequences

- The MVP avoids operating a second runtime before it provides clear value.
- Phase 2 requires a versioned data contract between the web application and Python analysis module.
- Python does not become the source of truth for import synchronization or transactional account data.
- Existing Recharts components can continue rendering advanced analysis results.

