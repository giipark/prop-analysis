import { expect, test } from "@playwright/test";
import { resetE2eDomain } from "./db";
import { uploadPair } from "./helpers";

test.beforeEach(resetE2eDomain);

test("dashboard applies multi-firm, multi-account, direction, and PnL filters", async ({ page }) => {
  await uploadPair(page);
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await expect(page.getByText("동기화가 완료되었습니다.")).toBeVisible();
  await uploadPair(page, undefined, "src/test/fixtures/fills-second-account.csv", "TRADEDAY");
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await expect(page.getByText("동기화가 완료되었습니다.")).toBeVisible();
  await page.goto("/dashboard?from=2026-08-01&to=2026-08-31&timeZone=Asia%2FSeoul&pnlMode=NET&direction=LONG");
  await page.getByLabel("프랍펌").selectOption({ label: "APEX" });
  const firstAccount = await page.getByLabel("계좌").locator("option").filter({ hasText: "PA-TEST-1" }).getAttribute("value");
  expect(firstAccount).toBeTruthy();
  await page.getByLabel("계좌").selectOption(firstAccount!);
  await page.getByRole("button", { name: "필터 적용" }).click();
  await expect(page.getByRole("article").filter({ hasText: "Net PnL" })).toContainText("$431.90");
  await page.getByLabel("프랍펌").selectOption([{ label: "APEX" }, { label: "Tradeday" }]);
  const accountValues = await page.getByLabel("계좌").locator("option").evaluateAll(
    (options) => options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
  );
  expect(accountValues).toHaveLength(2);
  await page.getByLabel("계좌").selectOption(accountValues);
  await page.getByRole("button", { name: "필터 적용" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.getAll("firm")).toHaveLength(2);
  await expect.poll(() => new URL(page.url()).searchParams.getAll("account")).toHaveLength(2);
  await expect(page.getByRole("article").filter({ hasText: "Net PnL" })).toContainText("$863.80");
  await expect(page.getByRole("heading", { name: "매매 성과 대시보드" })).toBeVisible();
  await expect(page.getByRole("article").filter({ hasText: "Net PnL" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Long / Short" })).toBeVisible();
  await page.getByLabel("프리셋 이름").fill("두 계좌 Long");
  await page.getByRole("button", { name: "현재 필터 저장" }).click();
  await expect(page.getByRole("link", { name: "두 계좌 Long" })).toBeVisible();
  await page.getByRole("link", { name: "두 계좌 Long" }).click();
  await expect.poll(() => new URL(page.url()).searchParams.getAll("account")).toHaveLength(2);
  await page.getByRole("button", { name: "삭제" }).click();
  await expect(page.getByRole("link", { name: "두 계좌 Long" })).toHaveCount(0);
});
