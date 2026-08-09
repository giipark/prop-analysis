import { spawn } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { Pool } from "pg";
import { auth } from "../../src/modules/auth/server";
import { closeDatabase } from "../../src/modules/database/client";
import { seedPropFirms } from "../../src/modules/database/seed-prop-firms";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../../src/modules/database/schema";
import { getDestructiveTestDatabaseUrl } from "../../src/test/database-safety";

export default async function globalSetup() {
  const uploadDirectory = process.env.PRIVATE_UPLOAD_DIR;
  if (!uploadDirectory) throw new Error("PRIVATE_UPLOAD_DIR is required for E2E isolation.");
  const testResultsRoot = resolve(process.cwd(), "test-results");
  const resolvedUploadDirectory = resolve(uploadDirectory);
  const uploadRelative = relative(testResultsRoot, resolvedUploadDirectory);
  if (!uploadRelative || uploadRelative.startsWith("..") || isAbsolute(uploadRelative)) {
    throw new Error("E2E uploads must stay inside the workspace test-results directory.");
  }
  await rm(resolvedUploadDirectory, { recursive: true, force: true });
  await mkdir(resolvedUploadDirectory, { recursive: true });
  const pool = new Pool({ connectionString: getDestructiveTestDatabaseUrl() });
  await pool.query(`
    TRUNCATE TABLE performance_fill_links, performance_records, fills, import_files, imports,
      filter_presets, prop_accounts, prop_firms, "session", "account", verification, "user"
    RESTART IDENTITY CASCADE
  `);
  const db = drizzle(pool, { schema });
  await seedPropFirms(db);
  await pool.end();
  await auth.api.createUser({
    body: { email: "admin@example.test", password: "E2e-Test-Password-123!", name: "E2E Admin", role: "admin" },
  });
  await closeDatabase();

  await cp(".next/static", ".next/standalone/.next/static", { recursive: true });

  const server = spawn(
    process.execPath,
    [".next/standalone/server.js"],
    { cwd: process.cwd(), env: { ...process.env, HOSTNAME: "127.0.0.1", PORT: "3100" }, shell: false, stdio: "inherit" },
  );
  await waitForServer(server);

  return async () => {
    server.kill();
    await new Promise<void>((resolve) => {
      if (server.exitCode !== null || server.signalCode !== null) return resolve();
      const forceTimer = setTimeout(() => {
        server.kill("SIGKILL");
        resolve();
      }, 5_000);
      server.once("exit", () => {
        clearTimeout(forceTimer);
        resolve();
      });
    });
    await closeDatabase();
    await rm(resolvedUploadDirectory, { recursive: true, force: true });
  };
}

async function waitForServer(server: ReturnType<typeof spawn>): Promise<void> {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`E2E server exited with code ${server.exitCode}.`);
    try {
      const response = await fetch("http://localhost:3100/api/health");
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("E2E server did not become ready within 120 seconds.");
}
