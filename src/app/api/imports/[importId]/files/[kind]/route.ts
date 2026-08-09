import { Readable } from "node:stream";
import { requireAdmin } from "@/modules/auth/require-admin";
import { openImportFile } from "@/modules/imports/file-download";
import type { PrivateObjectKind } from "@/modules/imports/storage/types";
import { toErrorResponse } from "@/modules/observability/errors";

type Context = { params: Promise<{ importId: string; kind: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  try {
    await requireAdmin(request.headers);
    const { importId, kind: rawKind } = await context.params;
    const kind = rawKind.toUpperCase();
    if (kind !== "PERFORMANCE" && kind !== "FILLS") {
      return Response.json({ code: "INVALID_FILE_KIND", message: "The import file kind is invalid." }, { status: 400 });
    }
    const file = await openImportFile(importId, kind as PrivateObjectKind);
    const filename = kind === "PERFORMANCE" ? "Performance.csv" : "Fills.csv";
    return new Response(Readable.toWeb(file.stream) as ReadableStream, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
        "content-length": String(file.byteSize),
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    return toErrorResponse(error, {
      fallbackCode: "IMPORT_FILE_DOWNLOAD_FAILED",
      fallbackMessage: "The import file could not be downloaded.",
    });
  }
}
