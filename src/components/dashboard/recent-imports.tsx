import type { listImports } from "@/modules/imports/history-queries";
import type { AwaitedReturn } from "@/modules/prop-accounts/types";
import { ImportHistoryTable } from "@/components/import-history-table";

export function RecentImports({ rows }: Readonly<{ rows: AwaitedReturn<typeof listImports> }>) {
  return <section className="chart-card wide"><h2>최근 CSV 가져오기</h2><ImportHistoryTable rows={rows.slice(0, 5)} /></section>;
}
