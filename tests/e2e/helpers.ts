import type { Page } from "@playwright/test";

export async function uploadPair(
  page: Page,
  performance = "src/test/fixtures/performance-small.csv",
  fills = "src/test/fixtures/fills-small.csv",
  firmCode = "APEX",
) {
  await page.goto("/imports/new");
  await page.getByLabel("프랍펌").selectOption(firmCode);
  await page.getByLabel("Performance.csv").setInputFiles(performance);
  await page.getByLabel("Fills.csv").setInputFiles(fills);
  await page.getByRole("button", { name: "검증하기" }).click();
}
