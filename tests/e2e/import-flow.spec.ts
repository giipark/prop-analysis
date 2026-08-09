import { expect, test } from "@playwright/test";
import { resetE2eDomain } from "./db";
import { uploadPair } from "./helpers";

test.beforeEach(resetE2eDomain);

test("administrator previews, confirms, deduplicates, and corrects a paired import", async ({ page }) => {
  await uploadPair(page);
  await expect(page.getByText("계좌 확인 완료")).toBeVisible();
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await expect(page.getByText("동기화가 완료되었습니다.")).toBeVisible();

  await uploadPair(page);
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await expect(page.getByText("동일한 파일이 이미 반영되어 변경하지 않았습니다.")).toBeVisible();

  await uploadPair(page, "src/test/fixtures/performance-corrected.csv", "src/test/fixtures/fills-corrected.csv");
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await expect(page.getByText(/비활성 3/)).toBeVisible();
});

test("unauthenticated users are redirected to login", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/accounts");
  await expect(page).toHaveURL(/\/login/);
  await context.close();
});
