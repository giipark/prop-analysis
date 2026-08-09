# Deployment

Status: Current

## 배포 전제

- 애플리케이션은 HTTPS 뒤에서 실행하고 `BETTER_AUTH_URL`을 실제 외부 HTTPS URL로 설정한다.
- PostgreSQL과 S3 호환 버킷은 공개 네트워크 접근을 제한한다.
- 운영은 `PRIVATE_STORAGE_DRIVER=s3`를 권장한다. 버킷 공개 접근 차단, 버전 관리, 기본 암호화를 켠다.
- `DATABASE_TEST_URL`과 `DESTRUCTIVE_TEST_DATABASE_RESET`은 테스트 작업에만 주입하고 운영 런타임에는 설정하지 않는다. 테스트 대상은 localhost의 `*_test` DB여야 하고 운영 DB URL과 달라야 한다.
- 비밀값은 이미지나 저장소가 아니라 배포 플랫폼의 secret store에서 주입한다.
- 리버스 프록시에서 `/api/imports/preview` 요청 본문을 52 MiB 이하로 제한하고 chunked 요청을 허용하지 않는다. 애플리케이션도 multipart 파싱 전에 `Content-Length`를 재검증한다.

## 순서

1. 변경 불가능한 이미지 태그로 이미지를 빌드하고 취약점 검사를 수행한다.
2. 운영 백업이 성공했는지 확인한다.
3. 같은 소스 리비전의 일회성 작업에서 `npm ci` 후 `npm run db:migrate`를 실행한다.
4. 마이그레이션 성공 후 새 이미지를 배포한다.
5. `GET /api/health`가 HTTP 200과 `{"status":"ok","database":"up"}`을 반환하는지 확인한다.
6. 관리자 로그인, 대시보드 조회, 작은 테스트 CSV의 미리보기까지만 점검한다. 점검 데이터는 확정하지 않아도 된다.
7. 오류율, `correlationId`, DB 연결 수, 저장소 오류를 관찰한다.

```powershell
docker build -t registry.example.com/prop-analysis-admin:$env:IMAGE_TAG .
docker push registry.example.com/prop-analysis-admin:$env:IMAGE_TAG
npm ci
npm run db:migrate
```

컨테이너는 3000번 포트를 열며 `/api/health`를 자체 health check로 사용한다. 로컬 파일 저장을 운영에서 선택하면 `/app/data/uploads`에 영속 볼륨을 마운트하고 단일 writer만 사용해야 한다.

## 롤백

새 이미지에 문제가 있으면 트래픽을 직전 정상 이미지로 되돌린다. 이미 적용한 마이그레이션을 자동으로 역실행하지 않는다. 모든 스키마 변경은 이전 앱과 함께 동작하는 expand/contract 방식이어야 하며, 그렇지 않은 변경은 배포 전에 별도 전환 계획이 필요하다. 데이터 문제는 검증된 백업을 새 DB/버킷으로 복구한 뒤 명시적으로 cutover한다.

## 보안 점검

- 로그인과 health 외 모든 페이지/API가 서버 세션을 확인한다.
- `Secure`, HTTP-only 세션 쿠키와 HSTS가 운영 HTTPS에서 활성화된다.
- CSP, frame 차단, MIME sniff 차단, referrer/permissions 정책을 유지한다.
- 로그 수집기가 CSV 본문, Authorization, 세션, DB/S3/Auth 비밀값을 수집하지 않는지 샘플로 확인한다.
- 애플리케이션에는 Tradovate 자격 증명 또는 주문 실행 코드가 없어야 한다.
