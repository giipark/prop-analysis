# Analytics Metrics

Status: Current

This document owns portfolio metric, filter, and grouping definitions. Record identities and commission linkage are defined in [Prop Trading Data](prop-trading-data.md).

## Default analytical population

Normal analytics include active Performance records whose exit timestamp, converted to the selected display timezone, falls in the requested date range. The default display timezone is `Asia/Seoul`; UTC remains the stored source of truth.

Inactive rows appear only in explicit audit views. Unmatched Fill commission is reported as a separate data-quality and cost value and is not silently assigned to a realized Performance record.

## PnL and activity metrics

- **Gross PnL**: sum of Performance Gross PnL.
- **Allocated commission**: sum of linked commission allocations for included Performance records.
- **Realized Net PnL**: Gross PnL minus allocated commission.
- **Total Fill commission**: commission across active Fills in scope, including unmatched Fills.
- **Performance records**: count of included Performance rows.
- **Round-trip contracts**: sum of included Performance quantities.
- **PnL per contract**: realized PnL divided by round-trip contracts.

The dashboard can display Gross or Net mode. Labels and tooltips must state which basis is active.

## Outcome metrics

- Win: PnL greater than zero.
- Loss: PnL less than zero.
- Break-even: PnL equal to zero.
- Win/loss/break-even rate: respective count divided by Performance-record count.
- Mean PnL: arithmetic average across included records.
- Median PnL: middle realized PnL after sorting, averaging the two middle values for an even count.
- Average win: mean of winning PnL values.
- Average loss: mean of losing PnL values.
- Profit factor: total winning PnL divided by the absolute total losing PnL.
- Payoff ratio: average win divided by the absolute average loss.
- Expectancy per record: total PnL divided by Performance-record count.

A metric with a zero denominator returns unavailable (`null`), never infinity or an accidental zero.

## Risk and sequence metrics

- Best and worst record use realized PnL under the selected Gross/Net mode.
- Closed-equity curve is the cumulative realized PnL ordered by exit instant and stable source key.
- Maximum drawdown is the largest peak-to-subsequent-trough decline in the closed-equity curve.
- Win streak and loss streak are maximum consecutive outcome runs; break-even ends either run.
- Drawdown and streak calculations use the same normalized order as the detail table.

## Daily metrics

Records are assigned to an exit date in the selected display timezone.

- Daily PnL: sum per exit date.
- Profitable/losing days: count of dates with positive/negative Daily PnL.
- Average and median Daily PnL: mean and median across active dates.
- Best/worst day: maximum/minimum Daily PnL.
- Best-day concentration: best positive Daily PnL divided by total positive Daily PnL.

## Filters

The normalized global filter supports:

- Calendar month or custom date range
- One, many, or all prop firms
- One, many, or all accounts constrained by selected firms
- Symbol
- Long/Short
- Win/Loss/Break-even
- Minimum and maximum quantity
- Gross/Net mode
- Display timezone

Every KPI, chart, ranking, table, and export on one view uses the same filter. Filter state is serialized into the URL. The administrator may save, apply, and delete named filter presets.

## Grouping dimensions

Queries may group by:

- Long/Short direction
- Symbol or product
- Quantity bucket
- Holding-duration bucket
- Entry time of day
- Exit weekday
- Day, week, or month
- Prop firm
- Individual account
- Selected account set
- Selected prop-firm set

Grouped totals must reconcile to the ungrouped total for the identical filter and PnL mode.

Reference acceptance values are maintained separately in the [sample data baseline](../reference/sample-data-baseline.md).

