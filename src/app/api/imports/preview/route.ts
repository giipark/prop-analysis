import { Readable } from "node:stream";
import { requireAdmin } from "@/modules/auth/require-admin";
import { createImportPreview } from "@/modules/imports/preview-service";
import { toErrorResponse } from "@/modules/observability/errors";

export const MAX_IMPORT_REQUEST_BYTES = 52 * 1024 * 1024;

function csvInput(file: File) {
  return {
    name: file.name,
    stream: () => Readable.fromWeb(file.stream() as never),
  };
}

export async function POST(request: Request): Promise<Response> {
  try {
    const session = await requireAdmin(request.headers);
    const contentLength = request.headers.get("content-length");
    if (contentLength === null) {
      return Response.json({ code: "CONTENT_LENGTH_REQUIRED", message: "Content-Length is required." }, { status: 411 });
    }
    const requestBytes = Number(contentLength);
    if (!Number.isSafeInteger(requestBytes) || requestBytes < 0) {
      return Response.json({ code: "INVALID_CONTENT_LENGTH", message: "Content-Length is invalid." }, { status: 400 });
    }
    if (requestBytes > MAX_IMPORT_REQUEST_BYTES) {
      return Response.json({ code: "IMPORT_REQUEST_TOO_LARGE", message: "The import request exceeds 52 MiB." }, { status: 413 });
    }
    const form = await request.formData();
    const firmCode = form.get("firmCode");
    const performance = form.get("performance");
    const fills = form.get("fills");
    const manualAccountId = form.get("manualAccountId");
    if (typeof firmCode !== "string" || !(performance instanceof File) || !(fills instanceof File)) {
      return Response.json({ code: "MISSING_IMPORT_FIELDS", message: "Prop firm and both CSV files are required." }, { status: 400 });
    }
    const preview = await createImportPreview({
      firmCode,
      performance: csvInput(performance),
      fills: csvInput(fills),
      manualAccountId: typeof manualAccountId === "string" ? manualAccountId : null,
      createdByUserId: session.user.id,
    });
    return Response.json(preview, { status: preview.accepted ? 200 : 422 });
  } catch (error) {
    return toErrorResponse(error, {
      fallbackCode: "IMPORT_PREVIEW_FAILED",
      fallbackMessage: "The import preview could not be created.",
    });
  }
}
