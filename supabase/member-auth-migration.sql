-- ECC 3.0 member authentication extension
-- 기존 기사/기자/관리자/제보/투표 자료는 삭제하지 않습니다.
-- Supabase SQL Editor에서 1회 실행하세요. 재실행해도 기존 profile role은 보존됩니다.
begin;

-- ECC 2.0 profile roles were admin/editor/reporter. Add a non-staff reader role
-- and make it the default for newly created accounts. Existing roles are untouched.
do $$
declare c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.profiles
  alter column role set default 'reader';
alter table public.profiles
  add constraint ecc_profiles_role_check
  check (role in ('reader','admin','editor','reporter'));

-- Ensure accounts that existed before the signup trigger also have a reader profile
-- only when they have no profile yet. Existing profile rows and privileges stay intact.
insert into public.profiles (id, display_name, role)
select u.id,
       coalesce(nullif(u.raw_user_meta_data->>'display_name',''), nullif(split_part(coalesce(u.email,''),'@',1),''), 'ECC 회원'),
       'reader'
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

create or replace function public.ecc_create_reader_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), nullif(split_part(coalesce(new.email,''),'@',1),''), 'ECC 회원'),
    'reader'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists ecc_auth_user_profile_created on auth.users;
create trigger ecc_auth_user_profile_created
after insert on auth.users
for each row execute function public.ecc_create_reader_profile();

-- A member may update their own display name, but cannot promote their own role.
create or replace function public.ecc_guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and old.role is distinct from new.role
     and not public.is_ecc_admin() then
    raise exception '회원 권한은 관리자만 변경할 수 있습니다.';
  end if;
  return new;
end;
$$;

drop trigger if exists ecc_profile_role_guard on public.profiles;
create trigger ecc_profile_role_guard
before update on public.profiles
for each row execute function public.ecc_guard_profile_role_change();

alter table public.profiles enable row level security;
drop policy if exists "ECC own profile update" on public.profiles;
create policy "ECC own profile update"
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

grant select, update on public.profiles to authenticated;

commit;
