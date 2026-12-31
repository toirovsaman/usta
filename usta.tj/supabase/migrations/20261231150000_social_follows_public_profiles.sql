create table if not exists public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_follows_pkey primary key (follower_id, followed_id),
  constraint user_follows_no_self check (follower_id <> followed_id)
);
create index if not exists user_follows_followed_idx on public.user_follows(followed_id, created_at desc);
alter table public.user_follows enable row level security;
drop policy if exists user_follows_public_read on public.user_follows;
create policy user_follows_public_read on public.user_follows for select to anon, authenticated using (true);
drop policy if exists user_follows_insert_own on public.user_follows;
create policy user_follows_insert_own on public.user_follows for insert to authenticated
with check (
  follower_id = (select auth.uid())
  and followed_id <> (select auth.uid())
  and not private.is_blocked_between((select auth.uid()), followed_id)
);
drop policy if exists user_follows_delete_own on public.user_follows;
create policy user_follows_delete_own on public.user_follows for delete to authenticated
using (follower_id = (select auth.uid()));
grant select, insert, delete on public.user_follows to authenticated;
grant select on public.user_follows to anon;

create or replace view public.public_profiles
with (security_barrier = true)
as
select id, username, full_name, avatar_url, created_at
from public.profiles
where coalesce(is_blocked, false) = false;
grant select on public.public_profiles to anon, authenticated;
