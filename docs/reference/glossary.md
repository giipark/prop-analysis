# Glossary

Status: Current

This glossary defines terms used throughout the Prop Analysis documentation.

| Term | Definition |
| --- | --- |
| Prop firm | A proprietary trading firm associated with one or more funded or simulated trading accounts. |
| Prop account | An account uniquely identified by a prop firm and the Tradovate external account ID. |
| Fill | A Tradovate execution row representing a buy or sell quantity at a price and timestamp. |
| Performance record | A Tradovate Performance export row that pairs a buy Fill and a sell Fill and reports realized Gross PnL. |
| Source key | Stable source identity used for synchronization. A Fill uses account plus Fill ID; a Performance record uses account plus buy Fill ID plus sell Fill ID. |
| Round-trip contracts | Sum of `qty` across Performance records. This is one-sided completed quantity, not the sum of buy and sell Fill quantities. |
| Gross PnL | Realized profit or loss reported by a Performance record before commissions. |
| Allocated commission | Fill commission assigned to linked Performance records in proportion to matched quantity without double counting. |
| Realized Net PnL | Gross PnL minus allocated commission for linked Fills. |
| Source trade date | Tradovate `_tradeDate`. It determines whether a row belongs to an authoritative import range. |
| Authoritative range | The confirmed account and source-date range for which an uploaded file pair is treated as the complete dataset. |
| Soft inactive | Preserved source row excluded from normal analytics because it was absent from a newer authoritative import covering its range. |
| Strategy-level trade | A user-intent trade episode that may include scale-in or scale-out activity. It cannot be inferred reliably from Performance and Fills exports alone. |

Performance record count must not be labeled as a definitive strategy-level trade count. The product uses **매매 기록** for Performance rows and **왕복 계약 수** for completed quantity.

