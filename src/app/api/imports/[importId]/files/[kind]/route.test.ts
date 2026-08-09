// @vitest-environment node

import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminSession } from "@/modules/auth/auth.test-support";
import { requireAdmin } from "@/modules/auth/require-admin";
import { openImportFile } from "@/modules/imports/file-download";

vi.mock("@/modules/auth/require-admin", () => ({ requireAdmin: vi.fn() }));
vi.mock("@/modules/imports/file-download", () => ({ openImportFile: vi.fn() }));

const request = () => new Request("http://localhost/api/imports/11111111-1111-4111-8111-111111111111/files/FILLS");
const context = { params: Promise.resolve({ importId: "11111111-1111-4111-8111-111111111111", kind: "FILLS" }) };

describe("GET /api/imports/[importId]/files/[kind]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires an administrator", async () => {
    vi.mocked(requireAdmin).mockRejectedValue({ status: 401 });
    const { GET } = await import("./route");
    expect((await GET(request(), context)).status).toBe(401);
  });

  it("proxies a private object as a non-cacheable attachment", async () => {
    vi.mocked(requireAdmin).mockResolvedValue(adminSession as never);
    vi.mocked(openImportFile).mockResolvedValue({ stream: Readable.from(Buffer.from("csv")), byteSize: 3 });
    const { GET } = await import("./route");
    const response = await GET(request(), context);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="Fills.csv"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toBe("csv");
  });
});
