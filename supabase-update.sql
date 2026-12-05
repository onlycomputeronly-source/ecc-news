-- ECC 2.0 데이터베이스 확장 SQL
-- 기존 articles / profiles / breaking_news 데이터는 삭제하지 않습니다.
create extension if not exists pgcrypto;

-- 기자 프로필 확장
alter table public.profiles add column if not exists department text;
alter table public.profiles add column if not exists position text;
alter table public.profiles add column if not exists beat text;
alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists photo_url text;
alter table public.profiles add column if not exists is_public boolean not null default true;

-- 기사 예약/수정 사유
alter table public.articles add column if not exists scheduled_at timestamptz;
alter table public.articles add column if not exists revision_note text;

-- 수정 이력
create table if not exists public.article_revisions(
 id uuid primary key default gen_random_uuid(),
 article_id uuid not null references public.articles(id) on delete cascade,
 editor_id uuid references auth.users(id) on delete set null,
 revision_note text,
 old_title text,
 old_summary text,
 old_body text,
 created_at timestamptz not null default now()
);

create or replace function public.ecc_capture_article_revision()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if old.title is distinct from new.title or old.summary is distinct from new.summary or old.body is distinct from new.body then
  insert into public.article_revisions(article_id,editor_id,revision_note,old_title,old_summary,old_body)
  values(old.id,auth.uid(),coalesce(new.revision_note,'기사 내용 수정'),old.title,old.summary,old.body);
 end if;
 return new;
end $$;
drop trigger if exists ecc_article_revision_trigger on public.articles;
create trigger ecc_article_revision_trigger before update on public.articles
for each row execute function public.ecc_capture_article_revision();

-- 개인 북마크
create table if not exists public.bookmarks(
 user_id uuid not null references auth.users(id) on delete cascade,
 article_id uuid not null references public.articles(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,article_id)
);

-- 독자 제보
create table if not exists public.news_tips(
 id uuid primary key default gen_random_uuid(),
 title text not null,
 body text not null,
 sender_name text,
 contact text,
 attachment_url text,
 status text not null default 'new' check(status in ('new','reviewing','closed')),
 created_at timestamptz not null default now()
);

-- 투표 및 선택지
create table if not exists public.polls(
 id uuid primary key default gen_random_uuid(),
 question text not null,
 active boolean not null default true,
 ends_at timestamptz,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create table if not exists public.poll_options(
 id uuid primary key default gen_random_uuid(),
 poll_id uuid not null references public.polls(id) on delete cascade,
 label text not null,
 sort_order int not null default 0
);
create table if not exists public.poll_votes(
 id uuid primary key default gen_random_uuid(),
 poll_id uuid not null references public.polls(id) on delete cascade,
 option_id uuid not null references public.poll_options(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 unique(poll_id,user_id)
);

alter table public.article_revisions enable row level security;
alter table public.bookmarks enable row level security;
alter table public.news_tips enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

-- Profiles: 공개 기자만 공개 페이지에서 읽을 수 있도록 정책 보강
drop policy if exists "public reporter profiles" on public.profiles;
create policy "public reporter profiles" on public.profiles for select to anon,authenticated using(is_public=true or id=auth.uid() or public.is_ecc_editor());

-- 수정 이력은 공개 기사에 대한 이력만 공개, 직원은 전체 조회
drop policy if exists "read article revisions" on public.article_revisions;
create policy "read article revisions" on public.article_revisions for select to anon,authenticated
using(exists(select 1 from public.articles a where a.id=article_id and a.status='published') or public.is_ecc_staff());

-- 북마크는 본인만 관리
drop policy if exists "bookmark own rows" on public.bookmarks;
create policy "bookmark own rows" on public.bookmarks for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());

-- 누구나 제보 가능, 직원만 열람/상태 변경
drop policy if exists "public submit tips" on public.news_tips;
create policy "public submit tips" on public.news_tips for insert to anon,authenticated with check(length(title)>0 and length(body)>0);
drop policy if exists "staff manage tips" on public.news_tips;
create policy "staff manage tips" on public.news_tips for all to authenticated using(public.is_ecc_staff()) with check(public.is_ecc_staff());

-- 공개 투표 읽기, 직원만 생성/수정/삭제
drop policy if exists "public read active polls" on public.polls;
create policy "public read active polls" on public.polls for select to anon,authenticated using(active=true or public.is_ecc_staff());
drop policy if exists "staff manage polls" on public.polls;
create policy "staff manage polls" on public.polls for all to authenticated using(public.is_ecc_editor()) with check(public.is_ecc_editor());
drop policy if exists "public read poll options" on public.poll_options;
create policy "public read poll options" on public.poll_options for select to anon,authenticated using(exists(select 1 from public.polls p where p.id=poll_id and p.active=true) or public.is_ecc_staff());
drop policy if exists "staff manage poll options" on public.poll_options;
create policy "staff manage poll options" on public.poll_options for all to authenticated using(public.is_ecc_editor()) with check(public.is_ecc_editor());

-- 투표 참여는 로그인 사용자만 가능. 중복 참여 방지는 unique(poll_id,user_id)
drop policy if exists "public read votes" on public.poll_votes;
drop policy if exists "authenticated read own votes" on public.poll_votes;
create policy "authenticated read own votes" on public.poll_votes for select to authenticated using(user_id=auth.uid());

-- 공개 결과는 집계값만 반환하고 투표자 ID는 노출하지 않습니다.
create or replace function public.ecc_poll_results(poll_id_input uuid)
returns table(option_id uuid, vote_count bigint)
language sql stable security definer set search_path=public as $$
 select po.id, count(pv.id)::bigint
 from public.poll_options po
 left join public.poll_votes pv on pv.option_id=po.id
 where po.poll_id=poll_id_input
 group by po.id, po.sort_order
 order by po.sort_order
$$;
grant execute on function public.ecc_poll_results(uuid) to anon,authenticated;
drop policy if exists "authenticated cast vote" on public.poll_votes;
create policy "authenticated cast vote" on public.poll_votes for insert to authenticated
with check(user_id=auth.uid() and exists(select 1 from public.polls p where p.id=poll_id and p.active=true and (p.ends_at is null or p.ends_at>now())));

-- 테이블 권한
grant select on public.profiles to anon,authenticated;
grant insert,update,delete on public.profiles to authenticated;
grant select on public.article_revisions to anon,authenticated;
grant select,insert,delete on public.bookmarks to authenticated;
grant insert on public.news_tips to anon,authenticated;
grant select,update on public.news_tips to authenticated;
grant select,insert,update,delete on public.polls,public.poll_options to authenticated;
grant select on public.polls,public.poll_options to anon;
grant select,insert on public.poll_votes to authenticated;
grant select on public.articles to anon,authenticated;
grant insert,update,delete on public.articles to authenticated;

-- 제보 첨부파일 버킷. 공개 파일 URL 사용(제보 자료는 민감정보 업로드를 피하도록 안내)
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ecc-submissions','ecc-submissions',true,8388608,array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict(id) do nothing;
drop policy if exists "public upload ecc submissions" on storage.objects;
create policy "public upload ecc submissions" on storage.objects for insert to anon,authenticated
with check(bucket_id='ecc-submissions');
drop policy if exists "public read ecc submissions" on storage.objects;
create policy "public read ecc submissions" on storage.objects for select to anon,authenticated
using(bucket_id='ecc-submissions');

-- 예약 발행 자동화 안내:
-- scheduled_at에 미래 시각을 저장합니다. 자동 발행에는 Supabase Edge Function + Cron이 필요합니다.
-- SQL Editor에서 pg_cron을 활성화하고, 별도 Edge Function을 주기적으로 호출해
-- status='draft' AND scheduled_at <= now()인 기사를 published로 바꾸세요.
-- 프런트엔드만으로 백그라운드 예약 발행은 보장할 수 없습니다.
