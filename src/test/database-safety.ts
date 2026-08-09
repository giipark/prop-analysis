type TestDatabaseConfiguration = {
  applicationUrl?: string;
  testUrl?: string;
  optIn?: string;
};

export function assertDestructiveTestDatabase(configuration: TestDatabaseConfiguration): string {
  const fail = (reason: string): never => {
    throw new Error(`Unsafe destructive test database configuration: ${reason}`);
  };
  const { applicationUrl, testUrl } = configuration;
  if (!applicationUrl || !testUrl) fail("both database URLs are required.");
  const safeApplicationUrl = applicationUrl as string;
  const safeTestUrl = testUrl as string;
  let application: URL;
  let test: URL;
  try {
    application = new URL(safeApplicationUrl);
    test = new URL(safeTestUrl);
  } catch {
    return fail("database URLs must be valid URLs.");
  }
  if (!/^postgres(ql)?:$/.test(test.protocol)) fail("only PostgreSQL is supported.");
  if (test.search || test.hash || application.search || application.hash) {
    fail("canonical URLs without query parameters or fragments are required.");
  }
  if (!["127.0.0.1", "localhost", "::1"].includes(test.hostname)) fail("the reset target must be local.");
  const databaseName = decodeURIComponent(test.pathname.replace(/^\//, ""));
  const applicationDatabaseName = decodeURIComponent(application.pathname.replace(/^\//, ""));
  if (!databaseName || !applicationDatabaseName) fail("both database names are required.");
  if (!databaseName.endsWith("_test")) fail("the database name must end with _test.");
  if (applicationDatabaseName === databaseName) fail("the application and test database names must differ.");
  if (configuration.optIn !== databaseName) fail(`set DESTRUCTIVE_TEST_DATABASE_RESET=${databaseName} to acknowledge the target.`);
  return safeTestUrl;
}

export function getDestructiveTestDatabaseUrl(): string {
  return assertDestructiveTestDatabase({
    applicationUrl: process.env.APPLICATION_DATABASE_URL,
    testUrl: process.env.DATABASE_TEST_URL,
    optIn: process.env.DESTRUCTIVE_TEST_DATABASE_RESET,
  });
}
