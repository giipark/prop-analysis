import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createLogger } from "./logger";

describe("structured logger", () => {
  it("redacts credentials and uploaded CSV bodies", async () => {
    let output = "";
    const destination = new Writable({ write(chunk, _encoding, done) { output += chunk.toString(); done(); } });
    const logger = createLogger(destination);
    logger.info({
      password: "pw",
      csv: "trade-data",
      headers: { authorization: "Bearer secret", cookie: "session=unsafe" },
      session: { token: "session-token" },
      accessToken: "access-token",
      refreshToken: "refresh-token",
      DATABASE_URL: "postgresql://unsafe",
      S3_SECRET_ACCESS_KEY: "s3-secret",
    }, "safe");
    await new Promise((resolve) => setImmediate(resolve));
    expect(output).not.toContain("trade-data");
    expect(output).not.toContain("Bearer secret");
    expect(output).not.toContain('"pw"');
    for (const secret of ["session=unsafe", "session-token", "access-token", "refresh-token", "postgresql://unsafe", "s3-secret"]) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain("[Redacted]");
  });
});
