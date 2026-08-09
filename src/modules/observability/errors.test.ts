import { describe, expect, it, vi } from "vitest";
import { toErrorResponse } from "./errors";

describe("toErrorResponse", () => {
  it("returns a stable code and correlation ID without exposing internal errors", async () => {
    const log = { warn: vi.fn(), error: vi.fn() };
    const response = toErrorResponse(new Error("database password leaked"), {
      fallbackCode: "IMPORT_FAILED", fallbackMessage: "The import failed.",
    }, log);
    expect(response.status).toBe(500);
    expect(response.headers.get("x-correlation-id")).toMatch(/^[0-9a-f-]{36}$/);
    const body = await response.json();
    expect(body).toMatchObject({ code: "IMPORT_FAILED", message: "The import failed." });
    expect(JSON.stringify(body)).not.toContain("password leaked");
    expect(log.error).toHaveBeenCalledWith(expect.objectContaining({ code: "IMPORT_FAILED" }), "request failed");
  });

  it("preserves safe structured status and code", async () => {
    const response = toErrorResponse({ status: 401, code: "UNAUTHORIZED" }, {
      fallbackCode: "FAILED", fallbackMessage: "Failed.", rejectedMessage: "Rejected.",
    }, { warn: vi.fn(), error: vi.fn() });
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "UNAUTHORIZED", message: "Rejected." });
  });
});
