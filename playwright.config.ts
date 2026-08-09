import { resolve } from "node:path";
import nextEnv from "@next/env";
import { defineConfig, devices } from "@playwright/test";
import { assertDestructiveTestDatabase } from "./src/test/database-safety";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());
if (!process.env.DATABASE_TEST_URL) throw new Error("DATABASE_TEST_URL is required for E2E tests.");
assertDestructiveTestDatabase({
  applicationUrl: process.env.APPLICATION_DATABASE_URL,
  testUrl: process.env.DATABASE_TEST_URL,
  optIn: process.env.DESTRUCTIVE_TEST_DATABASE_RESET,
});
process.env.DATABASE_URL = process.env.DATABASE_TEST_URL;
process.env.BETTER_AUTH_URL = "http://localhost:3100";
process.env.PRIVATE_STORAGE_DRIVER = "local";
process.env.PRIVATE_UPLOAD_DIR = resolve(process.cwd(), "test-results", "private-uploads");
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  globalSetup: "./tests/e2e/global.setup.ts",
  reporter: "list",
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      testIgnore: /auth\.setup\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: "test-results/.auth/admin.json" },
    },
  ],
});
