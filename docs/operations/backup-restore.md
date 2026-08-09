# Backup and Restore

Status: Current

PostgreSQL과 비공개 원본 객체는 하나의 논리적 데이터셋이다. 둘 다 백업하고 동일한 복구 시점으로 검증한다.

## PostgreSQL 백업

트래픽이 낮은 시간에 custom-format 백업을 만들고 종료 코드와 파일 크기를 확인한다. 백업 파일은 암호화된 별도 저장소로 이동한다.

```powershell
pg_dump --dbname "$env:DATABASE_URL" --format=custom --no-owner --no-acl --file prop-analysis-$(Get-Date -Format yyyyMMdd-HHmmss).dump
```

자동화는 백업 성공 여부, 보존 기간, 복사본 checksum을 기록한다. 원본 DB와 같은 디스크에만 보관하지 않는다.

## 오브젝트 저장소 백업

- 버킷 versioning과 provider 복제를 권장한다.
- 별도 백업 버킷은 다른 자격 증명과 삭제 보호를 사용한다.
- 로컬 driver라면 애플리케이션 쓰기를 잠시 중지한 일관된 시점에 `PRIVATE_UPLOAD_DIR` 전체를 암호화 백업한다.
- 객체 키, 크기, SHA-256은 DB의 `import_files`와 대조할 수 있어야 한다.

## 복구 리허설

기존 운영 DB나 버킷을 덮어쓰지 않는다.

1. 새 빈 PostgreSQL DB와 새 비공개 버킷을 만든다.
2. 아래처럼 새 DB에 복구한다.
3. 백업 시점 이후 필요한 추적 마이그레이션을 순서대로 적용한다.
4. 객체를 새 버킷에 복구하고 무작위 표본의 키, 크기, SHA-256을 DB와 비교한다.
5. 임시 애플리케이션을 새 DB/버킷에 연결해 health, 로그인, 가져오기 이력, 대시보드 합계를 확인한다.
6. 승인 후 설정을 새 대상에 cutover한다. 기존 대상은 보존 기간 동안 읽기 전용으로 유지한다.

```powershell
createdb --maintenance-db "$env:POSTGRES_ADMIN_URL" prop_analysis_restore
pg_restore --dbname "$env:RESTORE_DATABASE_URL" --no-owner --no-acl --exit-on-error .\prop-analysis-backup.dump
$env:DATABASE_URL = $env:RESTORE_DATABASE_URL
npm run db:migrate
```

## 복구 검증과 RPO/RTO

현재 MVP는 자동 PITR을 제공하지 않는다. 운영 시작 전에 허용 가능한 RPO/RTO를 정하고 그에 맞게 관리형 PostgreSQL PITR, 버킷 versioning/복제, 백업 주기와 리허설 주기를 구성한다. 복구 완료는 레코드 수만 아니라 대표 계좌의 Gross/commission/Net, 활성·비활성 건수, 원본 객체 hash까지 확인해야 한다.
