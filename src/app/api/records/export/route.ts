import { requireAdmin } from "@/modules/auth/require-admin";
import { exportFilteredRecords } from "@/modules/analytics/export-csv";
import { parsePortfolioFilter } from "@/modules/analytics/filter";
import { toErrorResponse } from "@/modules/observability/errors";

export async function GET(request: Request): Promise<Response> {
  try {
    await requireAdmin(request.headers);
    const url = new URL(request.url);
    const filter = parsePortfolioFilter(url.searchParams);
    const csv = await exportFilteredRecords(filter, {
      search: url.searchParams.get("search"),
      sort: {
        field: url.searchParams.get("sort") === "pnl" ? "PNL" : "EXIT",
        direction: url.searchParams.get("sortDirection") === "asc" ? "ASC" : "DESC",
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
    return toErrorResponse(error, {
      fallbackCode: "RECORD_EXPORT_FAILED",
      fallbackMessage: "The export could not be created.",
      statusMessages: { 413: "The export exceeds 250,000 rows." },
    });
  }
}
