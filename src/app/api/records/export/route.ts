import { requireAdmin } from "@/modules/auth/require-admin";
import { exportFilteredRecords } from "@/modules/analytics/export-csv";
import { parsePortfolioFilter } from "@/modules/analytics/filter";

export async function GET(request: Request): Promise<Response> {
  try {
    await requireAdmin(request.headers);
    const url = new URL(request.url);
    const filter = parsePortfolioFilter(url.searchParams);
    const csv = await exportFilteredRecords(filter, {
      search: url.searchParams.get("search"),
      sort: {
        field: url.searchParams.get("sort") === "pnl" ? "PNL" : "EXIT",
        direction: url.searchParams.get("direction") === "asc" ? "ASC" : "DESC",
      },
    });
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="prop-records-${filter.from}-${filter.to}.csv"`,
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    const structured = error && typeof error === "object" ? error as { status?: unknown; code?: unknown } : {};
    const status = typeof structured.status === "number" ? structured.status : 500;
    const code = typeof structured.code === "string" ? structured.code : status === 401 ? "UNAUTHORIZED" : "RECORD_EXPORT_FAILED";
    return Response.json({ code, message: status === 413 ? "The export exceeds 250,000 rows." : "The export could not be created." }, { status });
  }
}
