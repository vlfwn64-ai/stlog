-- ST LOG 친구 (Supabase › SQL Editor에서 한 번 실행)
-- friend_profiles: 내 공개 요약 한 줄 (닉네임·친구 코드·헬스장·티어/DOTS/3대/이번 주). 체중·세트·메모는 올리지 않는다.
-- friendships: 친구 신청(pending) → 상대가 수락(accepted). 서로 수락한 친구만 요약을 본다.
-- 표는 본인 줄만 직접 읽고 쓰고, 친구 목록·신청·수락은 아래 함수로만 한다.

create table if not exists public.friend_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  nickname text not null default '',
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  gym text not null default '',
  summary jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.friend_profiles enable row level security;

drop policy if exists "fp own read" on public.friend_profiles;
drop policy if exists "fp own insert" on public.friend_profiles;
drop policy if exists "fp own update" on public.friend_profiles;
create policy "fp own read" on public.friend_profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "fp own insert" on public.friend_profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy "fp own update" on public.friend_profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update on public.friend_profiles to authenticated;

create table if not exists public.friendships (
  a uuid not null references auth.users on delete cascade, -- 신청한 사람
  b uuid not null references auth.users on delete cascade, -- 받은 사람
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
alter table public.friendships enable row level security;
-- 직접 접근은 막고 함수로만
revoke all on public.friendships from anon, authenticated;

-- 내 친구 목록 + 받은/보낸 신청. 요약(summary)은 서로 수락한 친구만 보인다.
-- miracle: 요약은 본인이 써서 올리므로, 미라클(티어 9)이 진짜인지는 서버 명단으로 알려 준다 (miracle.sql 다음에 실행)
drop function if exists public.friend_list();
create function public.friend_list()
returns table (user_id uuid, nickname text, gym text, summary jsonb, status text, incoming boolean, miracle boolean)
language sql security definer set search_path = public stable as $$
  select p.user_id, p.nickname, p.gym,
         case when f.status = 'accepted' then p.summary else null end,
         f.status, (f.b = auth.uid()),
         exists (select 1 from public.miracle m where m.user_id = p.user_id)
  from public.friendships f
  join public.friend_profiles p on p.user_id = case when f.a = auth.uid() then f.b else f.a end
  where auth.uid() in (f.a, f.b);
$$;

-- 친구 코드로 신청. 상대가 이미 나에게 신청했으면 바로 친구가 된다.
-- 결과: 'sent' 'accepted' 'already' 'self' 'none'
create or replace function public.friend_request(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if auth.uid() is null then return 'none'; end if;
  select user_id into t from public.friend_profiles where code = upper(trim(p_code));
  if t is null then return 'none'; end if;
  if t = auth.uid() then return 'self'; end if;
  if exists (select 1 from public.friendships where (a = auth.uid() and b = t) or (a = t and b = auth.uid() and status = 'accepted')) then return 'already'; end if;
  update public.friendships set status = 'accepted' where a = t and b = auth.uid();
  if found then return 'accepted'; end if;
  insert into public.friendships (a, b) values (auth.uid(), t);
  return 'sent';
end $$;

-- 받은 신청 수락(true) 또는 거절(false)
create or replace function public.friend_respond(p_id uuid, p_ok boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_ok then
    update public.friendships set status = 'accepted' where a = p_id and b = auth.uid();
  else
    delete from public.friendships where a = p_id and b = auth.uid() and status = 'pending';
  end if;
end $$;

-- 친구 끊기 / 보낸 신청 취소
create or replace function public.friend_remove(p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.friendships where (a = auth.uid() and b = p_id) or (a = p_id and b = auth.uid());
$$;

revoke all on function public.friend_list() from public, anon;
revoke all on function public.friend_request(text) from public, anon;
revoke all on function public.friend_respond(uuid, boolean) from public, anon;
revoke all on function public.friend_remove(uuid) from public, anon;
grant execute on function public.friend_list() to authenticated;
grant execute on function public.friend_request(text) to authenticated;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_remove(uuid) to authenticated;
