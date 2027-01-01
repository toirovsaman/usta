-- USTA v47: unique community names, safe names and mixed photo/video posts.
create unique index if not exists communities_name_ci_uidx
  on public.communities (lower(btrim(name)));

create or replace function public.create_community(
  p_name text,
  p_description text default '',
  p_kind text default 'group',
  p_visibility text default 'public',
  p_username text default null
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_id uuid;
  v_username text;
  v_name text := btrim(coalesce(p_name,''));
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  if p_kind not in ('group','channel') then raise exception 'Недопустимый тип сообщества'; end if;
  if p_visibility not in ('public','private') then raise exception 'Недопустимый тип доступа'; end if;
  if char_length(v_name) not between 3 and 60 then
    raise exception 'Название должно содержать от 3 до 60 символов';
  end if;
  if v_name !~ '^[[:alnum:]][[:alnum:] .-]{1,58}[[:alnum:]]$' then
    raise exception 'Использованы запрещённые символы';
  end if;
  if char_length(coalesce(p_description,'')) > 500 then
    raise exception 'Описание не должно превышать 500 символов';
  end if;
  if exists(select 1 from public.communities c where lower(btrim(c.name))=lower(v_name)) then
    raise exception 'Это имя уже используется';
  end if;
  if p_username is not null and btrim(p_username)<>'' and
     (char_length(btrim(p_username)) not between 3 and 32 or btrim(p_username) !~ '^[A-Za-z0-9_]+$') then
    raise exception 'Недопустимые символы в @username';
  end if;

  select * into v_profile from public.profiles where id=v_user;
  if not found or coalesce(v_profile.is_blocked,false) then
    raise exception 'Аккаунт не может создавать сообщества';
  end if;
  if coalesce(v_profile.role,'')<>'admin'
     and (v_profile.subscription_expires_at is null or v_profile.subscription_expires_at<=now()) then
    raise exception 'Для создания группы или канала нужна активная подписка';
  end if;

  v_username:=lower(trim(both '_' from regexp_replace(coalesce(nullif(btrim(p_username),''),v_name),'[^a-zA-Z0-9_]+','_','g')));
  if char_length(v_username)<3 then v_username:='usta_'||substr(gen_random_uuid()::text,1,8); end if;
  if exists(select 1 from public.communities c where lower(c.username)=v_username) then
    raise exception 'Такой @username уже занят';
  end if;

  insert into public.communities(owner_id,kind,name,description,visibility,username,allow_comments)
  values(v_user,p_kind,v_name,coalesce(btrim(p_description),''),p_visibility,v_username,p_kind='group')
  returning id into v_id;
  insert into public.community_members(community_id,user_id,member_role)
  values(v_id,v_user,'owner');
  return v_id;
exception
  when unique_violation then
    raise exception 'Это имя уже используется';
end;
$$;

revoke all on function public.create_community(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.create_community(text,text,text,text,text) to authenticated;

alter table public.community_posts
  drop constraint if exists community_posts_body_check;
alter table public.community_posts
  add constraint community_posts_body_or_media_check
  check (
    (char_length(btrim(body)) between 1 and 5000)
    or coalesce(cardinality(media_paths),0)>0
  );

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
  'community-media','community-media',false,104857600,
  array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']
)
on conflict(id) do update set
  public=false,
  file_size_limit=104857600,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'];
