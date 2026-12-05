# 전자중앙통신(ECC) 뉴스 사이트 스타터

## 들어 있는 기능
- 연합뉴스형 메인 레이아웃 유지
- Supabase 데이터베이스에 기사/속보 영구 저장
- 관리자 이메일 로그인
- 기사 작성, 수정, 삭제, 임시 저장, 발행
- 대표 기사 지정, 이미지 업로드
- 분야별 뉴스, 검색, 기사 상세, 조회수, 속보 게시/해제

## 설정 순서
1. https://supabase.com 에서 프로젝트를 생성합니다.
2. Supabase의 SQL Editor에서 `supabase-schema.sql` 전체를 실행합니다.
3. Project Settings → API에서 Project URL과 anon/public key를 복사합니다.
4. `config.js`의 두 설정값을 실제 값으로 교체합니다.
5. Supabase Authentication → Users에서 관리자 이메일/비밀번호 계정을 생성합니다.
6. SQL Editor에서 아래 쿼리를 실행하고 이메일을 실제 관리자 이메일로 바꿉니다.

```sql
insert into public.profiles(id,display_name,role)
select id,'ECC 관리자','admin'
from auth.users
where email='관리자 이메일'
on conflict(id) do update set role='admin';
```

7. Live Server 등 로컬 웹서버로 `index.html`을 실행합니다.
8. `admin.html`에서 관리자 로그인 후 기사를 등록하고 발행합니다.

## 배포
정적 파일이므로 GitHub Pages 등 정적 호스팅에 올릴 수 있습니다. Supabase Authentication의 URL Configuration에 실제 사이트 주소를 등록하세요.

## 보안
- 브라우저 설정 파일에는 Supabase URL과 anon/public key만 입력합니다.
- `service_role` 키는 절대로 HTML, JS, GitHub에 넣지 마세요.
- 실제 접근 통제는 SQL에 포함된 Row Level Security(RLS) 정책이 수행합니다.
- 기자/편집자/관리자 역할은 `profiles.role`로 관리합니다. 초기 관리자 UI는 관리자 로그인 및 기사 관리 중심입니다.

## 데이터 보존
게시글은 웹브라우저나 서버 임시 파일이 아니라 Supabase PostgreSQL에 저장됩니다. 사이트를 닫거나 정적 호스팅 서버가 재시작되어도 데이터베이스의 글은 유지됩니다. 다만 무료 요금제의 사용량·일시정지 정책, 계정 삭제, 실수로 인한 삭제 가능성은 별도 관리가 필요합니다. 중요한 운영 데이터는 정기적으로 백업하세요.

## 아직 다음 단계에서 추가할 기능
댓글, 기자별 계정 관리 UI, 기사 승인 워크플로, 기사 수정 이력, 예약 발행, 첨부파일 업로드, 관리자 통계.
