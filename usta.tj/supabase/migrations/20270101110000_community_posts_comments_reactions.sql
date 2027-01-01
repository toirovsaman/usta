-- USTA community posts, group discussions, channel feeds and reactions.
alter table public.communities
  add column if not exists allow_comments boolean not null default true;
update public.communities set allow_comments=false where kind='channel' and allow_comments=true;

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_posts_feed_idx on public.community_posts(community_id,created_at desc);
create index community_posts_author_idx on public.community_posts(author_id,created_at desc);
alter table public.community_posts enable row level security;
revoke all on public.community_posts from anon,authenticated;
grant select on public.community_posts to anon,authenticated;
grant insert,update,delete on public.community_posts to authenticated;

create policy "Visible community posts"
on public.community_posts for select to anon,authenticated
using (exists (
  select 1 from public.communities c
  where c.id=community_posts.community_id
    and (c.visibility='public' or c.owner_id=(select auth.uid())
      or exists(select 1 from public.community_members cm
        where cm.community_id=c.id and cm.user_id=(select auth.uid())))
));
create policy "Members can post in groups and owners can post in channels"
on public.community_posts for insert to authenticated
with check (
  author_id=(select auth.uid())
  and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_blocked=false)
  and exists(select 1 from public.communities c where c.id=community_posts.community_id
    and ((c.kind='group' and exists(select 1 from public.community_members cm
      where cm.community_id=c.id and cm.user_id=(select auth.uid())))
      or (c.kind='channel' and c.owner_id=(select auth.uid()))))
);
create policy "Authors and owners can edit community posts"
on public.community_posts for update to authenticated
using (author_id=(select auth.uid()) or exists(
  select 1 from public.communities c where c.id=community_posts.community_id and c.owner_id=(select auth.uid())
))
with check (
  author_id=(select auth.uid()) or exists(
    select 1 from public.communities c where c.id=community_posts.community_id and c.owner_id=(select auth.uid())
  )
);
create policy "Authors and owners can delete community posts"
on public.community_posts for delete to authenticated
using (author_id=(select auth.uid()) or exists(
  select 1 from public.communities c where c.id=community_posts.community_id and c.owner_id=(select auth.uid())
));

create table public.community_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index community_post_comments_feed_idx on public.community_post_comments(post_id,created_at);
alter table public.community_post_comments enable row level security;
revoke all on public.community_post_comments from anon,authenticated;
grant select on public.community_post_comments to anon,authenticated;
grant insert,delete on public.community_post_comments to authenticated;
create policy "Visible community comments"
on public.community_post_comments for select to anon,authenticated
using (exists(
  select 1 from public.community_posts p join public.communities c on c.id=p.community_id
  where p.id=community_post_comments.post_id
    and (c.visibility='public' or c.owner_id=(select auth.uid())
      or exists(select 1 from public.community_members cm where cm.community_id=c.id and cm.user_id=(select auth.uid())))
));
create policy "Group members can comment"
on public.community_post_comments for insert to authenticated
with check (
  author_id=(select auth.uid())
  and exists(select 1 from public.community_posts p join public.communities c on c.id=p.community_id
    where p.id=community_post_comments.post_id and c.kind='group' and c.allow_comments=true
      and exists(select 1 from public.community_members cm where cm.community_id=c.id and cm.user_id=(select auth.uid())))
);
create policy "Comment authors and community owners can delete comments"
on public.community_post_comments for delete to authenticated
using (author_id=(select auth.uid()) or exists(
  select 1 from public.community_posts p join public.communities c on c.id=p.community_id
  where p.id=community_post_comments.post_id and c.owner_id=(select auth.uid())
));

create table public.community_post_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create index community_post_reactions_user_idx on public.community_post_reactions(user_id,created_at desc);
alter table public.community_post_reactions enable row level security;
revoke all on public.community_post_reactions from anon,authenticated;
grant select,insert,delete on public.community_post_reactions to authenticated;
create policy "Users can see their own community reactions"
on public.community_post_reactions for select to authenticated using(user_id=(select auth.uid()));
create policy "Users can react to visible posts"
on public.community_post_reactions for insert to authenticated
with check(user_id=(select auth.uid()) and exists(
  select 1 from public.community_posts p join public.communities c on c.id=p.community_id
  where p.id=community_post_reactions.post_id
    and (c.visibility='public' or c.owner_id=(select auth.uid())
      or exists(select 1 from public.community_members cm where cm.community_id=c.id and cm.user_id=(select auth.uid())))
));
create policy "Users can remove their own reactions"
on public.community_post_reactions for delete to authenticated using(user_id=(select auth.uid()));

create or replace function public.get_community_post_reaction_count(p_post_id uuid)
returns bigint language plpgsql stable security definer set search_path=public,pg_temp
as $$
declare v_count bigint;
begin
  if not exists(
    select 1 from public.community_posts p join public.communities c on c.id=p.community_id
    where p.id=p_post_id and (c.visibility='public' or c.owner_id=auth.uid()
      or exists(select 1 from public.community_members cm where cm.community_id=c.id and cm.user_id=auth.uid()))
  ) then raise exception 'Публикация недоступна'; end if;
  select count(*) into v_count from public.community_post_reactions where post_id=p_post_id;
  return v_count;
end;
$$;
revoke all on function public.get_community_post_reaction_count(uuid) from public;
grant execute on function public.get_community_post_reaction_count(uuid) to anon,authenticated;

create or replace function public.create_community(
  p_name text, p_description text default '', p_kind text default 'group', p_visibility text default 'public'
) returns uuid language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_user uuid:=auth.uid(); v_profile public.profiles%rowtype; v_id uuid;
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  if p_kind not in ('group','channel') then raise exception 'Недопустимый тип сообщества'; end if;
  if p_visibility not in ('public','private') then raise exception 'Недопустимый тип доступа'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 3 and 60 then raise exception 'Название должно содержать от 3 до 60 символов'; end if;
  if char_length(coalesce(p_description,'')) > 500 then raise exception 'Описание не должно превышать 500 символов'; end if;
  select * into v_profile from public.profiles where id=v_user;
  if not found or coalesce(v_profile.is_blocked,false) then raise exception 'Аккаунт не может создавать сообщества'; end if;
  if coalesce(v_profile.role,'')<>'admin'
    and (v_profile.subscription_expires_at is null or v_profile.subscription_expires_at<=now()) then
    raise exception 'Для создания группы или канала нужна активная подписка';
  end if;
  insert into public.communities(owner_id,kind,name,description,visibility,allow_comments)
  values(v_user,p_kind,btrim(p_name),coalesce(btrim(p_description),''),p_visibility,p_kind='group')
  returning id into v_id;
  insert into public.community_members(community_id,user_id,member_role) values(v_id,v_user,'owner');
  return v_id;
end;
$$;
revoke all on function public.create_community(text,text,text,text) from public,anon;
grant execute on function public.create_community(text,text,text,text) to authenticated;

create or replace function public.set_community_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at=now(); return new; end;
$$;
drop trigger if exists community_posts_updated_at on public.community_posts;
create trigger community_posts_updated_at before update on public.community_posts
for each row execute function public.set_community_updated_at();

do $$
begin
  begin alter publication supabase_realtime add table public.community_posts;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.community_post_comments;
  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.community_post_reactions;
  exception when duplicate_object then null; end;
end;
$$;
