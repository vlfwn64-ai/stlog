-- ST LOG 알림(개발자 공지) (Supabase › SQL Editor에서 한 번 실행. admin.sql을 먼저 실행해 둔 상태여야 함)
-- 누구나 읽기(게스트 포함), 관리자만 쓰기·지우기
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'update' check (kind in ('update', 'notice')),
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;

drop policy if exists "notices read" on public.notices;
drop policy if exists "notices admin insert" on public.notices;
drop policy if exists "notices admin delete" on public.notices;
create policy "notices read" on public.notices for select to anon, authenticated using (true);
create policy "notices admin insert" on public.notices for insert to authenticated with check (public.is_admin());
create policy "notices admin delete" on public.notices for delete to authenticated using (public.is_admin());

grant select on public.notices to anon, authenticated;
grant insert, delete on public.notices to authenticated;
