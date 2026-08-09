# Tradovate CSV Schema

Status: Current

The initial importer accepts the standard Tradovate Performance and Fills exports used by all supported prop firms. Prop firm selection is metadata; it does not select a different parser.

## Performance.csv

Observed headers, in source order:

```text
symbol,_priceFormat,_priceFormatType,_tickSize,buyFillId,sellFillId,qty,buyPrice,sellPrice,pnl,boughtTimestamp,soldTimestamp,duration
```

Mandatory analytical fields:

- `symbol`
- `buyFillId`
- `sellFillId`
- `qty`
- `buyPrice`
- `sellPrice`
- `pnl`
- `boughtTimestamp`
- `soldTimestamp`

Optional but retained fields:

- `_priceFormat`
- `_priceFormatType`
- `_tickSize`
- `duration`

A missing duration is stored as null, not zero. Direction is Long when `boughtTimestamp` precedes `soldTimestamp` and Short when the sell occurs first.

## Fills.csv

Observed headers, in source order:

```text
_id,_orderId,_contractId,_timestamp,_tradeDate,_action,_qty,_price,_active,_accountId,Fill ID,Order ID,Timestamp,Date,Account,B/S,Quantity,Price,_priceFormat,_priceFormatType,_tickSize,Contract,Product,Product Description,commission
```

Mandatory analytical and reconciliation fields:

- `_timestamp`
- `_tradeDate`
- `_accountId`
- `Fill ID`
- `Account`
- `B/S`
- `Quantity`
- `Price`
- `Contract`
- `Product`
- `commission`

The raw `_timestamp` is the canonical UTC instant. `_tradeDate` is the canonical synchronization date. Display `Timestamp` and `Date` values are retained only as source diagnostics.

Account detection reads `_accountId` and `Account`. Exactly one account must be present. If neither field can be read, the upload UI may accept one manual account ID. If multiple accounts are present, the MVP rejects the upload.

## Parsing Rules

- Decode and validate headers before accepting rows.
- Use exact decimal parsing for price, quantity, PnL, and commission.
- Treat accounting notation such as `$(160.00)` as `-160.00`.
- Never use a timestamp as a uniqueness key.
- Preserve source row number and a normalized source-row hash for diagnostics and synchronization.
- Additional unfamiliar columns produce a warning unless they conflict with a mandatory header.

