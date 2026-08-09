import type { DestinationStream } from "pino";
import pino from "pino";

const redact = {
  paths: [
    "password", "*.password", "secret", "*.secret", "csv", "*.csv", "body", "*.body",
    "authorization", "*.authorization", "headers.authorization", "req.headers.authorization",
    "cookie", "*.cookie", "cookies", "*.cookies", "headers.cookie", "req.headers.cookie", "headers.set-cookie",
    "session", "*.session", "sessionToken", "*.sessionToken", "token", "*.token",
    "accessToken", "*.accessToken", "refreshToken", "*.refreshToken",
    "DATABASE_URL", "*.DATABASE_URL", "databaseUrl", "*.databaseUrl",
    "S3_ACCESS_KEY_ID", "*.S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "*.S3_SECRET_ACCESS_KEY",
    "BETTER_AUTH_SECRET", "*.BETTER_AUTH_SECRET",
  ],
  censor: "[Redacted]",
};

export function createLogger(destination?: DestinationStream) {
  return pino({ level: process.env.LOG_LEVEL ?? "info", redact }, destination);
}

export const logger = createLogger();
