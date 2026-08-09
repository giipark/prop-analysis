# Prop Trading Data

Status: Current

This document owns the identity and relationship rules for prop firms, prop accounts, Tradovate Fills, and Performance records. Terminology is defined in the [glossary](../reference/glossary.md); source headers are defined in the [Tradovate CSV schema](../reference/tradovate-csv-schema.md).

## Supported prop firms

The initial firm list is fixed to:

1. APEX
2. 라이프업
3. Lucid
4. Tradeify
5. TPT
6. Legends Trading
7. Tradeday

Every firm uses the same Tradovate parser. Firm selection adds portfolio metadata; it never changes source parsing behavior.

## Prop account identity

A prop account is uniquely identified by:

```text
(prop_firm_id, external_account_id)
```

The source account label is retained, and the administrator may assign an alias. Account status is Active or Closed. Closing an account removes it from default selectors but never deletes its records.

If an upload maps a known external account to an inconsistent firm, synchronization stops with a mapping conflict. The administrator must explicitly resolve the account mapping before data changes are allowed.

## Fill identity and normalized data

A Fill source key is:

```text
(prop_account_id, fill_id)
```

Normalized Fill data retains:

- Source Fill, order, and contract identifiers when available
- Canonical UTC timestamp
- Tradovate source trade date
- Buy or sell action
- Exact decimal quantity and price
- Contract, product, and symbol data
- Exact decimal commission
- Source-row hash and import lineage
- Active/inactive state

Time is not a unique key. Multiple Fills can share the same timestamp.

## Performance record identity and normalized data

A Performance record source key is:

```text
(prop_account_id, buy_fill_id, sell_fill_id)
```

Normalized Performance data retains symbol and tick metadata, round-trip quantity, buy and sell prices, Gross PnL, bought and sold UTC timestamps, nullable duration, source-row hash, import lineage, and active/inactive state.

Direction and timing are derived as follows:

- Long: bought timestamp precedes sold timestamp; buy is entry and sell is exit.
- Short: sold timestamp precedes bought timestamp; sell is entry and buy is exit.
- The Performance source trade date is the linked exit Fill's source trade date.

## Performance-to-Fill linkage

Every Performance buy and sell Fill reference must resolve to a Fill in the paired upload. Linked quantities must reconcile with source Fill quantities.

A Fill may participate in more than one Performance record because of scale-in or scale-out behavior. Link records therefore store role, matched quantity, and allocated commission.

Commission allocation uses matched-quantity proportion at eight-decimal storage precision. Any remainder is assigned deterministically to the final link ordered by Performance source key. Allocations for one Fill must sum exactly to its source commission.

This linkage prevents shared Fill commission from being counted more than once.

## Counting rules

- **Performance-record count** is the number of active Performance rows in scope.
- **Round-trip contracts** is the sum of Performance `qty` in scope.
- **Fill-side quantity** normally counts both buy and sell sides and is therefore not the completed-contract KPI.
- **Strategy-level trade count** is not produced in the MVP because two CSV exports cannot reliably reconstruct user intent across scale-in and scale-out activity.

## Lineage and lifecycle

Each source row stores its first import, latest import, normalized source hash, updated timestamp, active flag, and superseding import when inactive. A previously inactive source key is reactivated rather than duplicated when it appears in a later authoritative import.

Lifecycle changes follow the canonical [import synchronization rules](import-synchronization.md).

