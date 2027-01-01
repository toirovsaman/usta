-- Community creation with server-side admin subscription bypass.
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('group','channel')),
  name text not null check (char_length(btrim(name)) between 3 and 60),
  description text not null default '' check (char_length(description) <= 500),
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (community_id,user_id)
);
create index communities_created_at_idx on public.communities(created_at desc);
create index communities_owner_id_idx on public.communities(owner_id);
create index community_members_user_id_idx on public.community_members(user_id);
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
revoke all on table public.communities, public.community_members from anon, authenticated;
grant select on table public.communities to anon, authenticated;
grant select on table public.community_members to authenticated;
create policy "Public communities and visible memberships"
on public.communities for select to anon, authenticated
using (
  visibility = 'public'
  or owner_id = (select auth.uid())
  or exists (select 1 from public.community_members cm
    where cm.community_id = communities.id and cm.user_id = (select auth.uid()))
);
create policy "Users can read their own community memberships"
on public.community_members for select to authenticated
using (user_id = (select auth.uid()));
create or replace function public.create_community(
  p_name text, p_description text default '', p_kind text default 'group', p_visibility text default 'public'
) returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_profile public.profiles%rowtype; v_id uuid;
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
  insert into public.communities(owner_id,kind,name,description,visibility)
  values(v_user,p_kind,btrim(p_name),coalesce(btrim(p_description),''),p_visibility)
  returning id into v_id;
  insert into public.community_members(community_id,user_id,member_role)
  values(v_id,v_user,'owner');
  return v_id;
end;
$$;
create or replace function public.join_community(p_community_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_visibility text;
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  select visibility into v_visibility from public.communities where id = p_community_id;
  if not found then raise exception 'Сообщество не найдено'; end if;
  if v_visibility <> 'public' then raise exception 'Это закрытое сообщество'; end if;
  insert into public.community_members(community_id,user_id,member_role)
  values(p_community_id,v_user,'member') on conflict (community_id,user_id) do nothing;
end;
$$;
revoke all on function public.create_community(text,text,text,text) from public, anon;
grant execute on function public.create_community(text,text,text,text) to authenticated;
revoke all on function public.join_community(uuid) from public, anon;
grant execute on function public.join_community(uuid) to authenticated;
