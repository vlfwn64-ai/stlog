-- ST LOG 기록 (사용자마다 한 줄). 지금 서버에 있는 그대로 적어 둔 것 (Supabase › SQL Editor에서 한 번 실행)
-- 앱(cloud.ts)은 updated_at이 마지막으로 본 값과 같을 때만 덮어쓴다. updated_at을 바꾸는 트리거를 달지 말 것.
create table if not exists public.user_data (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb,
  updated_at timestamptz default now()
);
alter table public.user_data enable row level security;

drop policy if exists "own data" on public.user_data;
create policy "own data" on public.user_data for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
