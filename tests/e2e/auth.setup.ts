import { test as setup, expect } from "@playwright/test";

setup("authenticate administrator", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("이메일").fill("admin@example.test");
  await page.getByLabel("비밀번호").fill("E2e-Test-Password-123!");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.context().storageState({ path: "test-results/.auth/admin.json" });
});
