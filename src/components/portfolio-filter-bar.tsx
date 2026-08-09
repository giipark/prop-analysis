import type { PortfolioFilter } from "@/modules/analytics/types";
import type { getPortfolioFilterOptions } from "@/modules/analytics/queries";
import type { AwaitedReturn } from "@/modules/prop-accounts/types";

type Options = AwaitedReturn<typeof getPortfolioFilterOptions>;

export function PortfolioFilterBar({ filter, options }: Readonly<{ filter: PortfolioFilter; options: Options }>) {
  return (
    <form method="get" className="portfolio-filter panel">
      <label>시작일<input type="date" name="from" defaultValue={filter.from} required /></label>
      <label>종료일<input type="date" name="to" defaultValue={filter.to} required /></label>
      <label>프랍펌<select name="firm" multiple defaultValue={filter.propFirmIds}>
        {options.firms.map((firm) => <option key={firm.id} value={firm.id}>{firm.label}</option>)}
      </select></label>
      <label>계좌<select name="account" multiple defaultValue={filter.accountIds}>
        {options.firms.map((firm) => <optgroup label={firm.label} key={firm.id}>
          {options.accounts.filter((account) => account.firmId === firm.id).map((account) => (
            <option key={account.id} value={account.id}>{account.label}{account.status === "CLOSED" ? " (종료)" : ""}</option>
          ))}
        </optgroup>)}
      </select></label>
      <label>종목<select name="symbol" multiple defaultValue={filter.symbols}>
        {options.symbols.map((symbol) => <option key={symbol} value={symbol}>{symbol}</option>)}
      </select></label>
      <fieldset><legend>방향</legend>
        <label><input type="checkbox" name="direction" value="LONG" defaultChecked={filter.directions.includes("LONG")} />Long</label>
        <label><input type="checkbox" name="direction" value="SHORT" defaultChecked={filter.directions.includes("SHORT")} />Short</label>
      </fieldset>
      <fieldset><legend>결과</legend>
        {(["WIN", "LOSS", "BREAK_EVEN"] as const).map((outcome) => (
          <label key={outcome}><input type="checkbox" name="outcome" value={outcome} defaultChecked={filter.outcomes.includes(outcome)} />{outcome}</label>
        ))}
      </fieldset>
      <label>최소 계약수<input name="minQuantity" inputMode="decimal" defaultValue={filter.minQuantity ?? ""} /></label>
      <label>최대 계약수<input name="maxQuantity" inputMode="decimal" defaultValue={filter.maxQuantity ?? ""} /></label>
      <label>PnL 기준<select name="pnlMode" defaultValue={filter.pnlMode}><option value="NET">Net</option><option value="GROSS">Gross</option></select></label>
      <input type="hidden" name="timeZone" value={filter.timeZone} />
      <button type="submit">필터 적용</button>
    </form>
  );
}
