import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/modules/auth/require-admin";
import { getPropAccount } from "@/modules/prop-accounts/queries";
import { setAccountStatus, updateAccountAlias } from "@/modules/prop-accounts/service";

async function updateAlias(formData: FormData) {
  "use server";
  await requireAdmin();
  const accountId = String(formData.get("accountId") ?? "");
  await updateAccountAlias(accountId, String(formData.get("alias") ?? ""));
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/accounts");
}

async function updateStatus(formData: FormData) {
  "use server";
  await requireAdmin();
  const accountId = String(formData.get("accountId") ?? "");
  const status = formData.get("status") === "CLOSED" ? "CLOSED" : "ACTIVE";
  await setAccountStatus(accountId, status);
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/accounts");
}

export default async function AccountDetailPage({ params }: Readonly<{ params: Promise<{ accountId: string }> }>) {
  const { accountId } = await params;
  const account = await getPropAccount(accountId);
  if (!account) notFound();
  return <div>
    <p className="eyebrow">ACCOUNT</p><h1>{account.displayLabel}</h1>
    <dl>
      <div><dt>프랍펌</dt><dd>{account.firmName}</dd></div>
      <div><dt>원본 계좌</dt><dd>{account.externalAccountId}</dd></div>
      <div><dt>원본 라벨</dt><dd>{account.sourceLabel}</dd></div>
      <div><dt>상태</dt><dd>{account.status}</dd></div>
      <div><dt>Performance 기록</dt><dd>{account.performanceRecordCount}</dd></div>
    </dl>
    <form action={updateAlias} className="panel">
      <input type="hidden" name="accountId" value={account.id} />
      <label>별칭<input name="alias" defaultValue={account.alias ?? ""} maxLength={80} /></label>
      <button type="submit">별칭 저장</button>
    </form>
    <form action={updateStatus} className="panel">
      <input type="hidden" name="accountId" value={account.id} />
      <input type="hidden" name="status" value={account.status === "ACTIVE" ? "CLOSED" : "ACTIVE"} />
      <button type="submit">{account.status === "ACTIVE" ? "계좌 종료" : "계좌 다시 활성화"}</button>
    </form>
  </div>;
}
