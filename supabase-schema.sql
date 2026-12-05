-- Supabase SQL Editor에서 전체 실행
create extension if not exists pgcrypto;

create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 role text not null default 'reporter' check(role in ('admin','editor','reporter')),
 created_at timestamptz not null default now()
);
create table if not exists public.articles(
 id uuid primary key default gen_random_uuid(),
 title text not null, summary text default '', body text not null,
 category text not null default '종합', cover_url text,
 author_id uuid references auth.users(id) on delete set null,
 author_name text not null default '전자중앙통신',
 status text not null default 'draft' check(status in ('draft','published')),
 is_featured boolean not null default false, views bigint not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.breaking_news(
 id uuid primary key default gen_random_uuid(), text text not null,
 article_id uuid references public.articles(id) on delete set null,
 active boolean not null default true, created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now()
);
create index if not exists articles_status_created_idx on public.articles(status,created_at desc);
create index if not exists articles_category_idx on public.articles(category);
create or replace function public.is_ecc_staff() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','editor','reporter'));
$$;
create or replace function public.is_ecc_editor() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role in ('admin','editor'));
$$;
create or replace function public.is_ecc_admin() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin');
$$;
alter table public.profiles enable row level security;
alter table public.articles enable row level security;
alter table public.breaking_news enable row level security;
drop policy if exists "profile own read" on public.profiles;
create policy "profile own read" on public.profiles for select to authenticated using(id=auth.uid() or public.is_ecc_editor());
drop policy if exists "admin profile manage" on public.profiles;
create policy "admin profile manage" on public.profiles for all to authenticated using(public.is_ecc_admin()) with check(public.is_ecc_admin());
drop policy if exists "published articles public read" on public.articles;
create policy "published articles public read" on public.articles for select to anon,authenticated using(status='published' or public.is_ecc_staff());
drop policy if exists "staff insert article" on public.articles;
create policy "staff insert article" on public.articles for insert to authenticated with check(public.is_ecc_staff() and author_id=auth.uid());
drop policy if exists "staff update own or editor" on public.articles;
create policy "staff update own or editor" on public.articles for update to authenticated using(author_id=auth.uid() or public.is_ecc_editor()) with check((author_id=auth.uid() or public.is_ecc_editor()) and public.is_ecc_staff());
drop policy if exists "editor delete article" on public.articles;
create policy "editor delete article" on public.articles for delete to authenticated using(public.is_ecc_editor());
drop policy if exists "active breaking public read" on public.breaking_news;
create policy "active breaking public read" on public.breaking_news for select to anon,authenticated using(active=true or public.is_ecc_staff());
drop policy if exists "staff breaking manage" on public.breaking_news;
create policy "staff breaking manage" on public.breaking_news for all to authenticated using(public.is_ecc_staff()) with check(public.is_ecc_staff());

create or replace function public.increment_article_views(article_id_input uuid)
returns void language sql security definer set search_path=public as $$
 update public.articles set views=views+1 where id=article_id_input and status='published';
$$;
grant execute on function public.increment_article_views(uuid) to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('article-images','article-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists "public read ecc images" on storage.objects;
create policy "public read ecc images" on storage.objects for select using(bucket_id='article-images');
drop policy if exists "staff upload ecc images" on storage.objects;
create policy "staff upload ecc images" on storage.objects for insert to authenticated with check(bucket_id='article-images' and public.is_ecc_staff());
drop policy if exists "staff update ecc images" on storage.objects;
create policy "staff update ecc images" on storage.objects for update to authenticated using(bucket_id='article-images' and public.is_ecc_staff()) with check(bucket_id='article-images' and public.is_ecc_staff());
drop policy if exists "staff delete ecc images" on storage.objects;
create policy "staff delete ecc images" on storage.objects for delete to authenticated using(bucket_id='article-images' and public.is_ecc_staff());

-- Auth > Users에서 계정을 만든 뒤 아래 예시를 실행해 해당 계정을 관리자 권한으로 등록하세요.
-- insert into public.profiles(id,display_name,role)
-- select id,'ECC 관리자','admin' from auth.users where email='관리자 이메일'
-- on conflict(id) do update set role='admin';
