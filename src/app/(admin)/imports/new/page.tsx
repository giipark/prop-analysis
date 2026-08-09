import { ImportUploadForm } from "@/components/import-upload-form";

export default function NewImportPage() {
  return (
    <div>
      <p className="eyebrow">IMPORT</p>
      <h1>Tradovate CSV 업로드</h1>
      <p>한 계좌의 Performance.csv와 Fills.csv를 함께 선택하세요. 검증 단계에서는 매매 데이터가 변경되지 않습니다.</p>
      <ImportUploadForm />
    </div>
  );
}
