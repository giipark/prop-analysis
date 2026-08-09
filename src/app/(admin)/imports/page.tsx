import { ImportHistoryTable } from "@/components/import-history-table";
import { listImports } from "@/modules/imports/history-queries";

export default async function ImportsPage() {
  const rows = await listImports();
  return <div><p className="eyebrow">IMPORTS</p><h1>CSV 가져오기 내역</h1><ImportHistoryTable rows={rows} /></div>;
}
