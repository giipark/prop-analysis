# Sample Data Baseline

Status: Current

This non-sensitive baseline comes from the supplied August 2026 Tradovate export pair. It contains no account identifier or original CSV body.

## Source profile

- Performance rows: 160
- Fill rows: 226
- Active exit dates: 6
- Observed symbols: `NQU6`, `MNQU6`
- Observed data interval: 2026-08-01 through 2026-08-07

## Reconciled acceptance values

| Metric | Expected value |
| --- | ---: |
| Performance records | 160 |
| Fills | 226 |
| Round-trip contracts | 274 |
| Gross PnL | $2,674.00 |
| Total Fill commission | $313.80 |
| Realized Net PnL | $2,360.20 |
| Wins | 104 |
| Losses | 54 |
| Break-even records | 2 |
| Win rate | 65.00% |
| Missing Performance-to-Fill references | 0 |
| Linked-quantity mismatches | 0 |

The Fill-side quantity total is 548 because each completed contract has both a buy and sell side. The canonical completed quantity is 274 round-trip contracts.

These values are the acceptance oracle for the reference verification command. The original files remain outside Git.

