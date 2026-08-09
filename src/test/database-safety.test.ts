import { describe, expect, it } from "vitest";
import { assertDestructiveTestDatabase } from "./database-safety";

describe("destructive test database guard", () => {
  const safe = {
    applicationUrl: "postgresql://user:pw@127.0.0.1:5432/prop_analysis",
    testUrl: "postgresql://user:pw@127.0.0.1:5432/prop_analysis_test",
    optIn: "prop_analysis_test",
  };

  it("accepts an explicitly acknowledged local *_test database", () => {
    expect(assertDestructiveTestDatabase(safe)).toBe(safe.testUrl);
  });

  it.each([
    { ...safe, optIn: undefined },
    { ...safe, optIn: "wrong_database" },
    { ...safe, testUrl: safe.applicationUrl, optIn: "prop_analysis" },
    { ...safe, testUrl: "postgresql://user:pw@db.example.com:5432/prop_analysis_test" },
    { ...safe, testUrl: "postgresql://user:pw@127.0.0.1:5432/prop_analysis" , optIn: "prop_analysis" },
    { ...safe, testUrl: "postgresql://user:pw@127.0.0.1:5432/prop_analysis_test?host=remote.example.com" },
    {
      ...safe,
      applicationUrl: "postgresql://different:credentials@localhost:5432/prop_analysis_test",
      testUrl: "postgresql://user:pw@127.0.0.1:5432/prop_analysis_test",
    },
  ])("rejects unsafe reset configuration", (input) => {
    expect(() => assertDestructiveTestDatabase(input)).toThrow(/destructive test database/i);
  });
});
