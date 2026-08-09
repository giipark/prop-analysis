import { expect, test } from "@playwright/test";
import { resetE2eDomain } from "./db";
import { uploadPair } from "./helpers";

test.beforeEach(resetE2eDomain);

test("administrator inspects import and record detail and downloads the filtered CSV", async ({ page }) => {
  await uploadPair(page);
  await page.getByRole("button", { name: "동기화 확정" }).click();
  await page.goto("/imports");
  await page.getByRole("link", { name: "완료" }).first().click();
  await expect(page.getByRole("heading", { name: "가져오기 상세" })).toBeVisible();
  const originalDownloadPromise = page.waitForEvent("download");
  await page.locator("li").filter({ hasText: "FILLS" }).getByRole("link", { name: "원본 다운로드" }).click();
  const originalDownload = await originalDownloadPromise;
  expect(originalDownload.suggestedFilename()).toBe("Fills.csv");
  await page.goto("/records?from=2026-08-01&to=2026-08-31&timeZone=Asia%2FSeoul&pnlMode=NET");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(3);
  await page.locator("tbody a").first().click();
  await expect(page.getByRole("heading", { name: "연결된 Fills" })).toBeVisible();
  await page.goBack();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "현재 필터 CSV 내보내기" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^prop-records-/);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const csv = Buffer.concat(chunks).toString("utf8");
  expect(csv).toContain("NQU6");
  expect(csv.trim().split(/\r?\n/)).toHaveLength(3);
});
