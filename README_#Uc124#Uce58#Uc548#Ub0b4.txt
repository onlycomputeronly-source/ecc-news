# ECC 3.0 회원·비주얼 뉴스 업데이트

이 패키지는 업로드된 ECC GitHub 저장소 ZIP을 기준으로 만든 추가/교체 파일입니다.
기존 기사·기자·제보·투표 데이터 테이블을 초기화하거나 삭제하지 않습니다.

## 포함 내용

### 개별 비주얼 뉴스 페이지
- `photo.html` — ECC PHOTO
- `video.html` — ECC VIDEO
- `graphic.html` — ECC GRAPHIC
- `issue.html` — ECC ISSUE
- `special.html` — ECC SPECIAL

각 페이지는 기존 `config.js`와 이미 배포된 `content_items` 테이블을 사용합니다. `status='published'`인 항목만 노출하며, 편집국에서 `admin.html` → 콘텐츠 메뉴로 등록할 수 있습니다. 비디오 페이지는 YouTube/Vimeo 임베드 주소와 MP4/WebM/OGG 주소를 지원합니다.

### 회원 페이지
- `signup.html` — 누구나 신청할 수 있는 일반 회원가입
- `login.html` — 이메일/비밀번호 로그인
- `mypage.html` — 회원 유형 및 표시 이름 확인·수정
- `reset-password.html` — 비밀번호 재설정 메일 및 새 비밀번호 등록
- `auth.js`, `auth-nav.js` — 공통 인증 기능 및 헤더 메뉴

회원가입 시 브라우저에서 role 값을 보내지 않습니다. DB 트리거가 신규 사용자를 `reader`로 등록합니다. 관리자·편집자·기자 권한은 기존 역할을 보존하며 일반 회원이 스스로 권한을 높이지 못하도록 보호합니다.

## 설치 방법

1. GitHub 저장소에서 기존 파일을 백업하거나 별도 브랜치를 만든 상태를 유지하세요.
2. ZIP에 들어 있는 파일을 저장소 루트에 업로드하면서 같은 이름의 기존 파일은 교체합니다. `supabase/member-auth-migration.sql`은 저장소 안의 `supabase` 폴더에 추가합니다.
3. `config.js`는 이 패키지에 포함되지 않습니다. **기존 `config.js`를 그대로 유지하세요.** service_role 키를 프론트엔드에 넣으면 안 됩니다.
4. Supabase Dashboard → SQL Editor에서 `supabase/member-auth-migration.sql` 내용을 실행합니다. 역할 제약을 확장하고 신규 가입 프로필 자동 생성 트리거를 추가합니다. 기존 `admin`/`editor`/`reporter` 역할은 유지됩니다.
5. GitHub Pages 배포가 끝나면 아래 주소를 확인합니다.
   - `/photo.html`
   - `/video.html`
   - `/graphic.html`
   - `/issue.html`
   - `/special.html`
   - `/signup.html`
   - `/login.html`
   - `/mypage.html`
   - `/reset-password.html`
6. Supabase Authentication → URL Configuration에서 Site URL과 Redirect URLs가 ECC 홈페이지 주소를 포함하는지 확인합니다. 이미 입력한 `https://onlycomputeronly-source.github.io/ecc-news/` 및 `https://onlycomputeronly-source.github.io/ecc-news/**`를 유지하면 됩니다.
7. 테스트 가입 후 이메일 인증을 완료하고 로그인·마이페이지·비밀번호 재설정을 확인합니다.

## 교체/추가 파일

교체: `index.html`, `admin.html`, `admin.js`
추가: `auth-nav.js`, `ecc-content-pages.js`, `auth.js`, `photo.html`, `video.html`, `graphic.html`, `issue.html`, `special.html`, `signup.html`, `login.html`, `mypage.html`, `reset-password.html`, `supabase/member-auth-migration.sql`

## 참고 및 제한

- 이 패키지는 사용자 제공 ZIP을 기반으로 한 코드 변경본입니다. 이 환경에서는 사용자의 Supabase 프로젝트에 실제 접속하거나 GitHub에 push할 수 없으므로, 실제 배포 및 실계정 테스트는 아직 수행하지 않았습니다.
- 콘텐츠 이미지에는 유효한 공개 HTTPS 이미지 주소를 입력해야 합니다. 관리 화면에 이미지 파일 직접 업로드 UI는 추가하지 않았고, 기존 `article-images` Storage bucket 공개 URL을 붙여 넣는 방식입니다.
- 동영상은 YouTube/Vimeo 또는 공개 HTTPS 미디어 URL을 사용하세요.
- Supabase의 Email provider와 URL Configuration은 사용자가 이미 켰다고 알려준 상태를 전제로 합니다.
