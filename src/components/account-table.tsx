import Link from "next/link";
import type { AwaitedReturn } from "@/modules/prop-accounts/types";
import type { listPropAccounts } from "@/modules/prop-accounts/queries";

type Account = AwaitedReturn<typeof listPropAccounts>[number];

export function AccountTable({ accounts }: Readonly<{ accounts: Account[] }>) {
  if (accounts.length === 0) return <p>표시할 계좌가 없습니다.</p>;
  return (
    <div className="table-scroll"><table>
      <thead><tr><th>프랍펌</th><th>계좌</th><th>상태</th><th>기록</th><th>Gross PnL</th></tr></thead>
      <tbody>{accounts.map((account) => <tr key={account.id}>
        <td>{account.firmName}</td>
        <td><Link href={`/accounts/${account.id}`}>{account.displayLabel}</Link><small>{account.externalAccountId}</small></td>
        <td>{account.status === "ACTIVE" ? "활성" : "종료"}</td>
        <td>{account.performanceRecordCount}</td>
        <td>{account.grossPnl}</td>
      </tr>)}</tbody>
    </table></div>
  );
}
