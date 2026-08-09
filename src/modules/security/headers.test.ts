import { describe, expect, it } from "vitest";
import { buildSecurityHeaders } from "./headers";

describe("security headers", () => {
  it("denies framing and constrains browser capabilities", () => {
    const headers = Object.fromEntries(buildSecurityHeaders(false).map(({ key, value }) => [key, value]));
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Strict-Transport-Security"]).toBeUndefined();
  });

  it("requires HTTPS persistence in production", () => {
    expect(buildSecurityHeaders(true)).toContainEqual({
      key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains",
    });
  });
});
