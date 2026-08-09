// @vitest-environment node

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminSession } from "@/modules/auth/auth.test-support";
import { requireAdmin } from "@/modules/auth/require-admin";
import { createImportPreview } from "@/modules/imports/preview-service";

vi.mock("@/modules/auth/require-admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/modules/imports/preview-service", () => ({ createImportPreview: vi.fn() }));

async function requestWithPair() {
  const fixture = async (name: string) => readFile(resolve(process.cwd(), "src", "test", "fixtures", name));
  const form = new FormData();
  form.set("firmCode", "APEX");
  form.set("performance", new File([await fixture("performance-small.csv")], "Performance.csv", { type: "text/csv" }));
  form.set("fills", new File([await fixture("fills-small.csv")], "Fills.csv", { type: "text/csv" }));
  return new Request("http://localhost/api/imports/preview", {
    method: "POST", body: form, headers: { "content-length": "4096" },
  });
}

describe("POST /api/imports/preview", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires an authenticated administrator", async () => {
    vi.mocked(requireAdmin).mockRejectedValue({ status: 401 });
    const { POST } = await import("./route");
    expect((await POST(await requestWithPair())).status).toBe(401);
  });

  it("passes the authenticated file pair to the preview service", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(createImportPreview).mockResolvedValue({ importId: "preview-1", accepted: true } as never);
    const { POST } = await import("./route");

    const response = await POST(await requestWithPair());

    expect({ status: response.status, body: await response.clone().json() }).toEqual({
      status: 200,
      body: { importId: "preview-1", accepted: true },
    });
    expect(createImportPreview).toHaveBeenCalledWith(expect.objectContaining({
      firmCode: "APEX",
      createdByUserId: "user-admin-1",
      performance: expect.objectContaining({ name: "Performance.csv" }),
      fills: expect.objectContaining({ name: "Fills.csv" }),
    }));
  });

  it("rejects oversized requests before multipart parsing", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    const { POST, MAX_IMPORT_REQUEST_BYTES } = await import("./route");
    const response = await POST(new Request("http://localhost/api/imports/preview", {
      method: "POST", headers: { "content-length": String(MAX_IMPORT_REQUEST_BYTES + 1) }, body: "not parsed",
    }));
    expect(response.status).toBe(413);
    expect(createImportPreview).not.toHaveBeenCalled();
  });

  it("rejects chunked requests without a declared size", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    const { POST } = await import("./route");
    const response = await POST(new Request("http://localhost/api/imports/preview", { method: "POST", body: "chunked" }));
    expect(response.status).toBe(411);
    expect(createImportPreview).not.toHaveBeenCalled();
  });
});
