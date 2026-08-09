import { Readable } from "node:stream";
import { requireAdmin } from "@/modules/auth/require-admin";
import { createImportPreview } from "@/modules/imports/preview-service";

function csvInput(file: File) {
  return {
    name: file.name,
    stream: () => Readable.fromWeb(file.stream() as never),
  };
}

export async function POST(request: Request): Promise<Response> {
  try {
    const session = await requireAdmin(request.headers);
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
    const structured = error && typeof error === "object" ? error as { status?: unknown; code?: unknown } : {};
    const status = typeof structured.status === "number" ? structured.status : 500;
    const code = typeof structured.code === "string"
      ? structured.code
      : status === 401 ? "UNAUTHORIZED" : "IMPORT_PREVIEW_FAILED";
    return Response.json({ code, message: status === 500 ? "The import preview could not be created." : "The request was rejected." }, { status });
  }
}
