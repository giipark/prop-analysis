import { requireAdmin } from "@/modules/auth/require-admin";
import { confirmImport } from "@/modules/imports/repositories";
import { toErrorResponse } from "@/modules/observability/errors";

type RouteContext = { params: Promise<{ importId: string }> };

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  try {
    const session = await requireAdmin(request.headers);
    const { importId } = await context.params;
    const body = await request.json() as { from?: unknown; to?: unknown; timeZone?: unknown };
    if (typeof body.from !== "string" || typeof body.to !== "string" || typeof body.timeZone !== "string") {
      return Response.json({ code: "INVALID_CONFIRMATION", message: "A date range and time zone are required." }, { status: 400 });
    }
    const result = await confirmImport({
      importId,
      from: body.from,
      to: body.to,
      timeZone: body.timeZone,
      confirmedByUserId: session.user.id,
    });
    return Response.json(result);
  } catch (error) {
    return toErrorResponse(error, {
      fallbackCode: "IMPORT_CONFIRMATION_FAILED",
      fallbackMessage: "The import could not be confirmed.",
    });
  }
}
