# ECC 2.0 적용 안내

## 포함 파일
기존 파일 교체: `index.html`, `article.html`, `admin.html`, `app.js`, `article.js`, `admin.js`, `style.css`, `config.js`
신규 파일: `reporters.html`, `reporter.html`, `reporters.js`, `reporter.js`, `search.html`, `search.js`, `tips.html`, `tips.js`, `polls.html`, `polls.js`, `bookmarks.html`, `bookmarks.js`
DB 확장: `supabase-update.sql`

## 1. 백업
현재 GitHub 저장소를 ZIP으로 백업합니다. 기존 `supabase-schema.sql`은 재실행하지 않습니다.

## 2. 데이터베이스
Supabase Dashboard → SQL Editor에서 `supabase-update.sql` 전체를 실행합니다. 기존 기사/계정/속보를 삭제하지 않는 확장 스크립트입니다.
실행 전 Supabase의 Database backup을 권장합니다. 정책 이름이 겹치거나 권한 오류가 발생하면 오류 전문을 확인해야 합니다.

## 3. GitHub
ZIP의 파일을 저장소 루트에 업로드하고 기존 파일은 교체, 신규 파일은 추가합니다. `config.js`는 현재 프로젝트의 URL과 Publishable/anon key를 유지합니다. Secret/service_role key를 브라우저 파일에 넣지 마세요.

## 4. 계정 및 역할
- 기자 개인 페이지는 `profiles`에 기자 정보가 있고 `is_public=true`인 계정만 공개됩니다.
- 관리자에서 기자 프로필을 편집하려면 해당 기자의 Supabase Auth 사용자 계정이 먼저 만들어져 있어야 합니다.
- 독자 투표 및 북마크는 Supabase Auth 로그인 사용자를 대상으로 합니다. 공개 독자 회원가입 UI는 이 패키지에 포함하지 않았으므로 Authentication에서 계정을 생성하거나 별도 회원가입 화면을 추가해야 합니다.

## 5. 구현 범위와 주의사항
- 기사 북마크: 로그인 사용자 개인 저장.
- 속보 알림: 메인 화면에서 Supabase Realtime으로 속보 테이블 변경을 감지해 화면을 갱신합니다. 브라우저 푸시 알림은 서비스워커/푸시 서버 설정이 필요하므로 실시간 화면 갱신으로 구현했습니다.
- 관련 기사, 기자 프로필, 기사 수정 이력, 날짜/상세 검색, 투표, 제보, 통계, 기사 공유/인쇄/글자 크기/다크 모드가 포함됩니다.
- 예약 발행: 예약 시각 저장은 구현되어 있습니다. 사이트 방문자가 없어도 자동 발행하려면 Supabase Edge Function과 Cron 설정이 추가로 필요합니다. 브라우저 코드만으로 서버 예약 실행을 보장하지 않습니다.
- 제보 파일 버킷은 공개 URL 방식입니다. 개인정보·민감자료 업로드를 피하도록 제보 화면에서 안내하고, 운영 전 비공개 버킷/접근 토큰 방식으로 강화하는 것을 권장합니다.
- 투표 결과는 집계값만 공개하며 투표자 ID는 공개하지 않습니다. 투표 참여는 계정 로그인 기반이며 계정당 한 번으로 제한됩니다.
- 조회수는 기존 `increment_article_views` RPC를 사용합니다.
- 기자 권한/프로필의 role 정책은 기존 RLS 정책을 유지합니다. `reporter` 역할은 자신의 기사 작성/수정 범위, `editor/admin`은 편집 기능 범위에 맞춰 운영하세요.

## 6. 테스트 순서
1. 메인 페이지에서 기사/속보가 표시되는지 확인
2. 기사 페이지에서 기자 링크, 관련 기사, 공유/인쇄/글자 크기 확인
3. 기자 프로필을 `profiles`에 등록한 뒤 기자단 목록/개인 페이지 확인
4. 관리자에서 기사 수정 후 수정 이력 표시 확인
5. 제보 제출 후 관리자 제보 관리에서 상태 변경 확인
6. 관리자에서 투표 생성 후 로그인 사용자로 참여/결과 확인
7. 관리자에서 예약 기사 저장 후 예약 자동화(Edge Function/Cron)를 별도로 설정

## 7. 주의
본 사이트는 가상 프로젝트이며 실제 언론사 또는 정부기관의 공식 매체가 아닙니다.
