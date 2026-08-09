import { randomUUID } from "node:crypto";
import { logger } from "./logger";

type Log = Pick<typeof logger, "warn" | "error">;
type ErrorOptions = {
  fallbackCode: string;
  fallbackMessage: string;
  rejectedMessage?: string;
  statusMessages?: Partial<Record<number, string>>;
};

export function toErrorResponse(error: unknown, options: ErrorOptions, log: Log = logger): Response {
  const structured = error && typeof error === "object" ? error as { status?: unknown; code?: unknown; name?: unknown } : {};
  const status = typeof structured.status === "number" && structured.status >= 400 && structured.status <= 599
    ? structured.status : 500;
  const code = typeof structured.code === "string"
    ? structured.code
    : status === 401 ? "UNAUTHORIZED" : options.fallbackCode;
  const correlationId = randomUUID();
  const details = {
    correlationId,
    code,
    status,
    errorType: typeof structured.name === "string" ? structured.name : "UnknownError",
  };
  if (status >= 500) log.error(details, "request failed");
  else log.warn(details, "request rejected");
  const message = options.statusMessages?.[status]
    ?? (status >= 500 ? options.fallbackMessage : options.rejectedMessage ?? "The request was rejected.");
  return Response.json({ code, message, correlationId }, {
    status,
    headers: { "x-correlation-id": correlationId, "cache-control": "private, no-store" },
  });
}
