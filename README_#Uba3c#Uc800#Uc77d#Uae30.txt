# ECC 3.0 통합 구현 패키지

이 패키지는 ECC NEWS의 기존 Supabase 기사·프로필·속보 구조를 유지하면서 3.0 기능을 확장하기 위한 파일 세트입니다.

## 포함 기능

### 뉴스 및 독자
- 메인 뉴스: 기존 기사/속보 데이터 사용, 검색 및 카테고리 이동 유지
- 기사 상세: 이미지 반응형 처리, 관련 기사
- 북마크: 로그인 사용자는 Supabase 계정 동기화, 비로그인 사용자는 브라우저 로컬 저장
- 공감: Supabase 계정 기준 전역 집계
- 댓글: 로그인 사용자 작성 → 편집국 승인 후 공개
- 기자단 공개 디렉터리
- 뉴스 제보 접수 및 편집국 상태 관리
- 독자 투표: Supabase 인증, 1계정 1표, 공개 결과
- 뉴스레터 구독 신청 저장

### 전문 콘텐츠
- ECC PHOTO / VIDEO / SPECIAL / GRAPHIC / ISSUE / DATA / RAIL / SCHOOL 콘텐츠 허브
- ECC MARKET: 출처와 기준 시각을 가진 시장 지표 표시
- ECC LIVE: 라이브 이벤트 및 시간순 업데이트
- 관리자 콘텐츠 등록 및 발행 관리

### 뉴스룸
- 로그인 및 역할 확인
- 기자·편집자·관리자 권한에 따른 메뉴 제어
- 기사 작성, 임시 저장, 검토 요청, 승인·발행, 반려
- 예약 발행 필드 및 자동 발행 Edge Function
- 기사 수정 전 버전 자동 보관\n- ECC LIVE 이벤트 및 타임라인 업데이트 등록·공개 관리
- 댓글 승인/삭제, 제보 상태 변경
- 콘텐츠·투표·시장 지표 관리
- 뉴스레터 구독자 및 활동기록 확인

## 배포 전 필수 절차

1. **현재 GitHub 저장소를 먼저 백업하거나 별도 브랜치에서 작업하세요.**
2. Supabase SQL Editor에서 `ecc_3.0_migration.sql`을 실행하세요. 이 SQL은 기존 게시글을 삭제하지 않고 필요한 컬럼과 테이블을 추가합니다. ECC 2.0에서 이미 생성한 article_revisions, bookmarks, news_tips, polls 테이블은 기존 형식을 보존하며 확장합니다.
3. 기존 `config.js`는 그대로 두세요. Supabase URL과 공개 키를 교체하거나 service_role 키를 프런트엔드에 넣지 마세요.
4. 패키지 파일을 GitHub 저장소의 루트에 반영하세요. `index.html`, `app.js`, `article.html`, `article.js`, `admin.html`, `admin.js` 등 같은 이름의 파일은 교체 대상입니다.
5. `style.css`, `config.js`, 기존 이미지/자산, `supabase-schema.sql`은 이 패키지에서 변경하지 않습니다.
6. Supabase Authentication에서 공개 사용자 회원가입을 허용할지 확인하세요. 댓글·공감·투표는 로그인 계정이 필요합니다. 이메일 인증이 켜져 있으면 가입 후 메일 인증이 필요할 수 있습니다.
7. 공개 기자단은 `profiles.is_public=true`이고 `role='reporter'`인 프로필만 노출됩니다.

## 예약 발행 자동화 설정

예약 기사 자동 발행은 SQL을 실행하는 것만으로 주기 실행되지 않습니다. Edge Function과 GitHub Actions를 설정해야 합니다.

1. Supabase CLI로 `supabase/functions/ecc-scheduled-publisher` 함수를 배포하세요.
2. Edge Function 환경 변수 `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ECC_CRON_SECRET`을 설정하세요. service_role 키는 서버 측 secret에만 둡니다.
3. GitHub 저장소 Settings → Secrets and variables → Actions에 아래 두 값을 등록하세요.
   - `ECC_SCHEDULED_PUBLISHER_URL`: 배포된 함수 URL
   - `ECC_CRON_SECRET`: Edge Function에 설정한 동일한 비밀값
4. `.github/workflows/ecc-scheduled-publisher.yml`을 저장소에 추가하면 15분 간격으로 예약 기사를 확인합니다.

## 정확한 기능 범위 / 외부 연동 필요

- ECC MARKET은 실제 금융 시세 API를 임의로 가장하지 않습니다. 출처와 기준 시각이 있는 행만 표시합니다. 외부 제공기관/API 계약 또는 API 키를 확보한 뒤 서버 측 Edge Function으로 자동 갱신을 연결해야 합니다.
- 뉴스레터 페이지는 구독 신청을 저장합니다. 실제 이메일 발송·확인·수신거부 처리는 Mailchimp, Resend 등 메일 발송 공급자를 선택해 연동해야 합니다.
- ECC VIDEO는 영상 파일 직접 호스팅 대신 외부 영상 URL을 연결하는 방식입니다.
- ECC LIVE는 이벤트와 업데이트를 DB에서 읽는 공개 페이지입니다. 관리자 패널의 콘텐츠 등록은 일반 콘텐츠 허브를 관리하며, 라이브 이벤트·업데이트 전용 작성 UI는 별도 후속 확장 대상입니다.
- 실시간 방문자 분석, 외부 금융 API 연결, 자동 메일 캠페인, 고급 파일 업로드/CDN, 이미지 편집은 공급자·키·정책이 필요해 이 패키지에서 임의로 활성화하지 않았습니다.

## 중요한 보안 사항

- 프런트엔드에는 Supabase anon/publishable key만 사용하세요.
- service_role 키, SMTP 비밀번호, 금융 API 비밀키를 HTML/JS/GitHub 소스에 넣지 마세요.
- 뉴스 댓글은 승인 전 공개되지 않습니다.
- 기사 수정 이력은 이전 기사 스냅샷을 편집자/관리자만 조회하도록 구성했습니다.
- 북마크는 현재 브라우저 저장 방식이라 다른 기기와 동기화되지 않습니다.
- 공감은 로그인된 계정 기준으로 집계되며, 클라이언트 로컬 숫자를 전역 숫자로 혼동하지 않습니다.

## 적용 후 점검

- 기존 기사 목록·대표 기사·속보·기사 상세가 정상 표시되는지 확인
- 관리자 로그인 및 기사 임시 저장/검토/발행 확인
- 기자 계정으로 검토 요청 후 편집자 계정으로 승인 테스트
- 댓글 작성 후 관리자 승인 전에는 공개되지 않는지 확인
- 공감 버튼을 로그인 계정으로 눌렀을 때 전역 수치가 증가하는지 확인
- 제보, 투표, 북마크, 공개 기자단 확인
- 예약 발행은 Edge Function과 Actions Secret 설정 후 테스트
