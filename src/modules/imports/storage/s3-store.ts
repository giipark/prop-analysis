import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createPrivateStorageKey } from "./storage-key";
import { PrivateStorageError, type PrivateObjectStore, type PutPrivateObject, type StoredPrivateObject } from "./types";

type S3Sender = { send(command: never): Promise<unknown> };

export class S3PrivateObjectStore implements PrivateObjectStore {
  private readonly bucket: string;
  private readonly client: S3Sender;

  constructor(options: { bucket: string; client: S3Sender }) {
    this.bucket = options.bucket;
    this.client = options.client;
  }

  async put(input: PutPrivateObject): Promise<StoredPrivateObject> {
    const key = createPrivateStorageKey(input.kind);
    const chunks: Buffer[] = [];
    const hash = createHash("sha256");
    let byteSize = 0;
    for await (const chunk of input.stream) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      byteSize += buffer.byteLength;
      if (input.maxBytes !== undefined && byteSize > input.maxBytes) {
        throw new PrivateStorageError("FILE_TOO_LARGE", "The upload exceeds the allowed byte size.");
      }
      chunks.push(buffer);
      hash.update(buffer);
    }
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: Buffer.concat(chunks),
      ContentType: "text/csv",
      ServerSideEncryption: "AES256",
    }) as never);
    return { key, byteSize, sha256: hash.digest("hex") };
  }

  async open(key: string): Promise<Readable> {
    validateKey(key);
    const result = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }) as never) as {
      Body?: Readable | { transformToByteArray(): Promise<Uint8Array> };
    };
    if (!result.Body) throw new Error("The private object has no response body.");
    if (result.Body instanceof Readable) return result.Body;
    return Readable.from(Buffer.from(await result.Body.transformToByteArray()));
  }

  async delete(key: string): Promise<void> {
    validateKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }) as never);
  }
}

export function createS3Client(options: {
  region: string; endpoint?: string; accessKeyId?: string; secretAccessKey?: string;
}): S3Client {
  return new S3Client({
    region: options.region,
    endpoint: options.endpoint,
    forcePathStyle: Boolean(options.endpoint),
    credentials: options.accessKeyId && options.secretAccessKey
      ? { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey }
      : undefined,
  });
}

function validateKey(key: string): void {
  if (!/^imports\/[a-zA-Z0-9_-]+\/(performance|fills)\.csv$/.test(key)) {
    throw new PrivateStorageError("INVALID_OBJECT_KEY", "The private object key is invalid.");
  }
}
