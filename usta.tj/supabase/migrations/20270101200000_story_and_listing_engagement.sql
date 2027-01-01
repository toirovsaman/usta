-- Instagram-style engagement for USTA stories and marketplace posts.
create table if not exists public.user_story_views (
  id bigint generated always as identity primary key,
  story_id uuid not null references public.user_stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(story_id, viewer_id)
);
create index if not exists user_story_views_story_idx on public.user_story_views(story_id, created_at desc);
alter table public.user_story_views enable row level security;
revoke all on public.user_story_views from public, anon, authenticated;
grant select, insert on public.user_story_views to authenticated;
drop policy if exists user_story_views_insert_self on public.user_story_views;
create policy user_story_views_insert_self on public.user_story_views for insert to authenticated
with check (viewer_id=(select auth.uid()) and exists(select 1 from public.user_stories s where s.id=story_id and s.expires_at>now() and s.user_id<>(select auth.uid())));
drop policy if exists user_story_views_read_owner on public.user_story_views;
create policy user_story_views_read_owner on public.user_story_views for select to authenticated
using (exists(select 1 from public.user_stories s where s.id=story_id and s.user_id=(select auth.uid())));

create table if not exists public.user_story_comments (
  id bigint generated always as identity primary key,
  story_id uuid not null references public.user_stories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists user_story_comments_story_idx on public.user_story_comments(story_id, created_at);
alter table public.user_story_comments enable row level security;
revoke all on public.user_story_comments from public, anon, authenticated;
grant select, insert, delete on public.user_story_comments to authenticated;
drop policy if exists user_story_comments_read_active on public.user_story_comments;
create policy user_story_comments_read_active on public.user_story_comments for select to anon,authenticated
using (exists(select 1 from public.user_stories s where s.id=story_id and s.expires_at>now()));
drop policy if exists user_story_comments_insert_self on public.user_story_comments;
create policy user_story_comments_insert_self on public.user_story_comments for insert to authenticated
with check (user_id=(select auth.uid()) and exists(select 1 from public.user_stories s where s.id=story_id and s.expires_at>now()));
drop policy if exists user_story_comments_delete_author_or_owner on public.user_story_comments;
create policy user_story_comments_delete_author_or_owner on public.user_story_comments for delete to authenticated
using (user_id=(select auth.uid()) or exists(select 1 from public.user_stories s where s.id=story_id and s.user_id=(select auth.uid())));

create table if not exists public.listing_comments (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists listing_comments_listing_idx on public.listing_comments(listing_id, created_at);
alter table public.listing_comments enable row level security;
revoke all on public.listing_comments from public, anon, authenticated;
grant select on public.listing_comments to anon, authenticated;
grant insert, delete on public.listing_comments to authenticated;
drop policy if exists listing_comments_read_visible on public.listing_comments;
create policy listing_comments_read_visible on public.listing_comments for select to anon,authenticated
using (exists(select 1 from public.listings l where l.id=listing_id and (l.status='active' or l.user_id=(select auth.uid()))));
drop policy if exists listing_comments_insert_active on public.listing_comments;
create policy listing_comments_insert_active on public.listing_comments for insert to authenticated
with check (user_id=(select auth.uid()) and exists(select 1 from public.listings l where l.id=listing_id and l.status='active'));
drop policy if exists listing_comments_delete_author_or_owner on public.listing_comments;
create policy listing_comments_delete_author_or_owner on public.listing_comments for delete to authenticated
using (user_id=(select auth.uid()) or exists(select 1 from public.listings l where l.id=listing_id and l.user_id=(select auth.uid())));

create or replace function public.get_user_story_view_count(p_story_id uuid)
returns bigint language sql stable security definer set search_path=public,pg_temp
as $$
  select count(*) from public.user_story_views v
  join public.user_stories s on s.id=v.story_id
  where v.story_id=p_story_id and s.user_id=(select auth.uid());
$$;
revoke all on function public.get_user_story_view_count(uuid) from public,anon,authenticated;
grant execute on function public.get_user_story_view_count(uuid) to authenticated;
