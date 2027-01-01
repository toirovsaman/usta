-- USTA v27: Instagram-style profiles, subscription stories, Telegram handles and admin analytics.
alter table public.communities add column if not exists username text;
create unique index if not exists communities_username_uidx on public.communities(lower(username)) where username is not null;
update public.communities set username = lower(regexp_replace(name, '[^a-zA-Z0-9_]+', '_', 'g')) || '_' || substr(id::text,1,6) where username is null;

create or replace function public.create_community(
  p_name text, p_description text default '', p_kind text default 'group', p_visibility text default 'public',
  p_username text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_profile public.profiles%rowtype; v_id uuid; v_username text;
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  if p_kind not in ('group','channel') then raise exception 'Недопустимый тип сообщества'; end if;
  if p_visibility not in ('public','private') then raise exception 'Недопустимый тип доступа'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 3 and 60 then raise exception 'Название должно содержать от 3 до 60 символов'; end if;
  if char_length(coalesce(p_description,'')) > 500 then raise exception 'Описание не должно превышать 500 символов'; end if;
  select * into v_profile from public.profiles where id = v_user;
  if not found or coalesce(v_profile.is_blocked,false) then raise exception 'Аккаунт не может создавать сообщества'; end if;
  if coalesce(v_profile.role,'') <> 'admin'
     and (v_profile.subscription_expires_at is null or v_profile.subscription_expires_at <= now()) then
    raise exception 'Для создания группы или канала нужна активная подписка';
  end if;
  v_username := lower(trim(both '_' from regexp_replace(coalesce(nullif(p_username,''),p_name), '[^a-zA-Z0-9_]+', '_', 'g')));
  if char_length(v_username) < 3 then v_username := 'usta_' || substr(gen_random_uuid()::text,1,8); end if;
  if exists(select 1 from public.communities where lower(username)=v_username) then
    raise exception 'Такой @username уже занят';
  end if;
  insert into public.communities(owner_id,kind,name,description,visibility,username)
  values(v_user,p_kind,btrim(p_name),coalesce(btrim(p_description),''),p_visibility,v_username)
  returning id into v_id;
  insert into public.community_members(community_id,user_id,member_role) values(v_id,v_user,'owner');
  return v_id;
end;
$$;
revoke all on function public.create_community(text,text,text,text) from public, anon, authenticated;
revoke all on function public.create_community(text,text,text,text,text) from public, anon;
grant execute on function public.create_community(text,text,text,text,text) to authenticated;

create table if not exists public.page_view_events (
  id bigint generated always as identity primary key,
  visitor_key text not null check (char_length(visitor_key) between 16 and 80),
  user_id uuid references public.profiles(id) on delete set null,
  route text not null default 'home' check (char_length(route) <= 80),
  created_at timestamptz not null default now()
);
create index if not exists page_view_events_created_idx on public.page_view_events(created_at desc);
create index if not exists page_view_events_visitor_idx on public.page_view_events(visitor_key,created_at desc);
alter table public.page_view_events enable row level security;
revoke all on public.page_view_events from public, anon, authenticated;
grant insert on public.page_view_events to anon, authenticated;
drop policy if exists page_view_events_insert on public.page_view_events;
create policy page_view_events_insert on public.page_view_events for insert to anon, authenticated
with check (user_id is null or user_id = (select auth.uid()));

create or replace function public.get_usta_admin_dashboard()
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_user uuid := auth.uid(); v_role text; v_result jsonb;
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  select role into v_role from public.profiles where id=v_user;
  if coalesce(v_role,'') <> 'admin' then raise exception 'Недостаточно прав'; end if;
  select jsonb_build_object(
    'generated_at',now(),
    'visits_24h',(select count(*) from public.page_view_events where created_at>=now()-interval '24 hours'),
    'visitors_24h',(select count(distinct visitor_key) from public.page_view_events where created_at>=now()-interval '24 hours'),
    'visits_7d',(select count(*) from public.page_view_events where created_at>=now()-interval '7 days'),
    'visitors_7d',(select count(distinct visitor_key) from public.page_view_events where created_at>=now()-interval '7 days'),
    'users_total',(select count(*) from public.profiles),
    'users_7d',(select count(*) from public.profiles where created_at>=now()-interval '7 days'),
    'users_24h',(select count(*) from public.profiles where created_at>=now()-interval '24 hours'),
    'listings_total',(select count(*) from public.listings),
    'listings_active',(select count(*) from public.listings where status='active' and not coalesce(is_paused,false) and (expires_at is null or expires_at>now())),
    'listings_pending',(select count(*) from public.listings where status='pending_payment'),
    'listing_views_total',(select count(*) from public.listing_views),
    'messages_total',(select count(*) from public.conversation_messages),
    'communities_total',(select count(*) from public.communities),
    'community_members_total',(select count(*) from public.community_members),
    'community_posts_total',(select count(*) from public.community_posts),
    'stories_active',(select count(*) from public.user_stories where expires_at>now()),
    'subscriptions_active',(select count(*) from public.profiles where role='admin' or subscription_expires_at>now())
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.get_usta_admin_dashboard() from public,anon,authenticated;
grant execute on function public.get_usta_admin_dashboard() to authenticated;

create table if not exists public.user_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null,
  caption text not null default '' check (char_length(caption)<=180),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '24 hours'
);
create index if not exists user_stories_expires_idx on public.user_stories(expires_at desc);
create index if not exists user_stories_user_idx on public.user_stories(user_id,created_at desc);
alter table public.user_stories enable row level security;
revoke all on public.user_stories from public,anon,authenticated;
grant select,insert,delete on public.user_stories to authenticated;
grant select on public.user_stories to anon;
drop policy if exists user_stories_read_active on public.user_stories;
create policy user_stories_read_active on public.user_stories for select to anon,authenticated using (expires_at>now());
drop policy if exists user_stories_insert_subscribed on public.user_stories;
create policy user_stories_insert_subscribed on public.user_stories for insert to authenticated
with check (
 user_id=(select auth.uid()) and exists(
  select 1 from public.profiles p where p.id=(select auth.uid())
  and (p.role='admin' or p.subscription_expires_at>now())
 )
);
drop policy if exists user_stories_delete_own on public.user_stories;
create policy user_stories_delete_own on public.user_stories for delete to authenticated using(user_id=(select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('usta-stories','usta-stories',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists usta_stories_storage_read on storage.objects;
create policy usta_stories_storage_read on storage.objects for select to anon,authenticated using(bucket_id='usta-stories');
drop policy if exists usta_stories_storage_insert on storage.objects;
create policy usta_stories_storage_insert on storage.objects for insert to authenticated
with check (
 bucket_id='usta-stories' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and (p.role='admin' or p.subscription_expires_at>now()))
);
drop policy if exists usta_stories_storage_delete on storage.objects;
create policy usta_stories_storage_delete on storage.objects for delete to authenticated
using(bucket_id='usta-stories' and (storage.foldername(name))[1]=(select auth.uid())::text);
