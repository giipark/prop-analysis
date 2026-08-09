import { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { describe, expect, it, vi } from "vitest";
import { S3PrivateObjectStore } from "./s3-store";

describe("S3PrivateObjectStore", () => {
  it("uploads a bounded private encrypted object under a randomized key", async () => {
    const send = vi.fn().mockResolvedValue({});
    const store = new S3PrivateObjectStore({ bucket: "private-imports", client: { send } });

    const stored = await store.put({ kind: "FILLS", name: "Fills.csv", stream: Readable.from("a,b") });

    expect(stored).toMatchObject({ byteSize: 3 });
    expect(stored.key).toMatch(/^imports\/[a-zA-Z0-9_-]+\/fills\.csv$/);
    const command = send.mock.calls[0][0];
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({
      Bucket: "private-imports",
      Key: stored.key,
      Body: Buffer.from("a,b"),
      ContentType: "text/csv",
      ServerSideEncryption: "AES256",
    });
  });

  it("rejects an upload before contacting S3 when its byte limit is exceeded", async () => {
    const send = vi.fn();
    const store = new S3PrivateObjectStore({ bucket: "private-imports", client: { send } });
    await expect(store.put({
      kind: "PERFORMANCE", name: "Performance.csv", stream: Readable.from("large"), maxBytes: 3,
    })).rejects.toMatchObject({ code: "FILE_TOO_LARGE" });
    expect(send).not.toHaveBeenCalled();
  });

  it("opens and deletes private objects through authenticated SDK calls", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce({ Body: Readable.from("csv") })
      .mockResolvedValueOnce({});
    const store = new S3PrivateObjectStore({ bucket: "private-imports", client: { send } });

    const stream = await store.open("imports/random/fills.csv");
    expect(await streamToString(stream)).toBe("csv");
    await store.delete("imports/random/fills.csv");
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetObjectCommand);
    expect(send.mock.calls[1][0]).toBeInstanceOf(DeleteObjectCommand);
  });
});

async function streamToString(stream: Readable): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}
