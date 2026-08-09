# Prop Analysis Admin

Tradovate에서 수동으로 내보낸 `Performance.csv`와 `Fills.csv`를 계좌별로 동기화하고, 프랍펌·계좌·기간별 매매 성과를 조회하는 비공개 관리자 웹 앱입니다. 주문 실행, Tradovate 로그인/API 인증, 포지션 변경 기능은 포함하지 않습니다.

## 주요 기능

- APEX, 라이프업, Lucid, Tradeify, TPT, Legends Trading, Tradeday 지원
- 두 CSV를 한 쌍으로 검증한 뒤 확정하는 조회 전용 가져오기
- 계좌/원본 날짜 범위 기준 권위적 동기화: 추가, 수정, 동일 건 유지, 재활성화, 누락 건 비활성화
- 프랍펌·계좌·기간·종목·매수/매도·승패·계약수·Gross/Net PnL 필터
- KPI, 누적/일별/시간대별 PnL, 분포, Long/Short, 랭킹, 거래 기록 상세
- 필터 프리셋, 가져오기 감사 이력, 필터된 CSV 내보내기
- 로컬 비공개 디렉터리 또는 S3 호환 비공개 오브젝트 저장소

## 로컬 실행

Node.js 20.9 이상, Docker Desktop이 필요합니다.

```powershell
Copy-Item .env.example .env.local
docker compose up -d postgres
npm ci
npm run db:migrate
npm run admin:create -- --email admin@example.com --name Admin
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. `.env.local`의 `BETTER_AUTH_SECRET`은 32자 이상의 무작위 값으로 반드시 교체하세요. 관리자 생성 명령은 비밀번호를 화면에 표시하지 않고 입력받으며, 공개 회원가입은 비활성화되어 있습니다.

## 환경 변수

| 이름 | 필수 | 설명 |
| --- | --- | --- |
| `DATABASE_URL` | 예 | 애플리케이션 PostgreSQL 연결 URL |
| `DATABASE_TEST_URL` | 테스트 | 통합/E2E 전용 PostgreSQL URL. 운영 DB와 분리해야 함 |
| `APPLICATION_DATABASE_URL` | 테스트 | 파괴 테스트 안전 비교용 비테스트 DB URL |
| `DESTRUCTIVE_TEST_DATABASE_RESET` | 테스트 | 초기화할 `*_test` DB 이름과 정확히 같은 명시적 승인값 |
| `BETTER_AUTH_SECRET` | 예 | 32자 이상 인증 비밀키 |
| `BETTER_AUTH_URL` | 예 | 외부 HTTPS 기준 URL. 로컬은 `http://localhost:3000` |
| `PRIVATE_STORAGE_DRIVER` | 예 | `local` 또는 `s3` |
| `PRIVATE_UPLOAD_DIR` | local | `public/` 밖의 비공개 저장 경로 |
| `S3_REGION`, `S3_BUCKET` | s3 | S3 리전과 비공개 버킷 |
| `S3_ENDPOINT` | 선택 | R2/MinIO 등 S3 호환 endpoint |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | 선택 | 인스턴스 역할을 쓰지 않을 때만 함께 설정 |
| `LOG_LEVEL` | 선택 | Pino 로그 수준, 기본 `info` |

S3 객체는 무작위 키와 AES-256 서버측 암호화를 사용합니다. 버킷의 공개 접근을 차단하고 최소 권한 IAM 정책을 적용하세요.

## 검증

```powershell
$env:DESTRUCTIVE_TEST_DATABASE_RESET = "prop_analysis_test"
$env:APPLICATION_DATABASE_URL = "postgresql://prop_analysis:prop_analysis_local@127.0.0.1:5432/prop_analysis"
npm test
npm run test:integration
npm run test:e2e
npm run typecheck
npm run lint
npm run build
```

실제 기준 CSV 검증:

```powershell
npm run verify:reference -- --performance C:\path\to\Performance.csv --fills C:\path\to\Fills.csv
```

## 컨테이너

```powershell
docker build -t prop-analysis-admin:local .
docker run --rm -p 3000:3000 --env-file .env.production prop-analysis-admin:local
```

배포 전에 별도 마이그레이션 작업에서 `npm ci`와 `npm run db:migrate`를 실행해야 합니다. 자세한 절차는 [배포](docs/operations/deployment.md), [백업 및 복구](docs/operations/backup-restore.md), [문서 인덱스](docs/README.md)를 참고하세요.
