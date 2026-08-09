import { AccountTable } from "@/components/account-table";
import { listPropAccounts } from "@/modules/prop-accounts/queries";

export default async function AccountsPage({ searchParams }: Readonly<{ searchParams: Promise<{ closed?: string }> }>) {
  const { closed } = await searchParams;
  const includeClosed = closed === "1";
  const accounts = await listPropAccounts({ includeClosed });
  return <div>
    <p className="eyebrow">ACCOUNTS</p><h1>프랍 계좌</h1>
    <p><a href={includeClosed ? "/accounts" : "/accounts?closed=1"}>{includeClosed ? "활성 계좌만 보기" : "종료 계좌 포함"}</a></p>
    <AccountTable accounts={accounts} />
  </div>;
}
