-- Instagram-style direct messages and private community photo attachments.
alter table public.conversations alter column listing_id drop not null;

create unique index if not exists conversations_direct_pair_uidx
on public.conversations (least(buyer_id,seller_id), greatest(buyer_id,seller_id))
where listing_id is null;

create or replace function public.get_or_create_direct_conversation(p_recipient_id uuid)
returns uuid
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_id uuid;
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  if p_recipient_id is null or p_recipient_id=v_user then raise exception 'Нельзя написать самому себе'; end if;
  if not exists(select 1 from public.profiles p where p.id=p_recipient_id and p.is_blocked=false)
     or not exists(select 1 from public.profiles p where p.id=v_user and p.is_blocked=false) then
    raise exception 'Пользователь недоступен';
  end if;
  if exists(select 1 from public.user_blocks b where
    (b.blocker_id=v_user and b.blocked_id=p_recipient_id)
    or (b.blocker_id=p_recipient_id and b.blocked_id=v_user)) then
    raise exception 'Переписка недоступна';
  end if;
  select c.id into v_id from public.conversations c
  where c.listing_id is null
    and ((c.buyer_id=v_user and c.seller_id=p_recipient_id)
      or (c.buyer_id=p_recipient_id and c.seller_id=v_user))
  limit 1;
  if v_id is not null then return v_id; end if;
  insert into public.conversations(listing_id,buyer_id,seller_id,listing_title,listing_photo_url)
  values(null,v_user,p_recipient_id,'Личное сообщение',null)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    select c.id into v_id from public.conversations c
    where c.listing_id is null
      and ((c.buyer_id=v_user and c.seller_id=p_recipient_id)
        or (c.buyer_id=p_recipient_id and c.seller_id=v_user))
    limit 1;
  end if;
  return v_id;
end;
$$;
revoke all on function public.get_or_create_direct_conversation(uuid) from public,anon;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;

alter table public.community_posts
  add column if not exists media_paths text[] not null default '{}';

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('community-media','community-media',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=8388608,
  allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists community_media_member_read on storage.objects;
create policy community_media_member_read on storage.objects
for select to anon,authenticated
using(
  bucket_id='community-media'
  and exists(
    select 1 from public.communities c
    where c.id::text=(storage.foldername(name))[1]
      and (c.visibility='public' or c.owner_id=(select auth.uid())
        or exists(select 1 from public.community_members cm
          where cm.community_id=c.id and cm.user_id=(select auth.uid())))
  )
);

drop policy if exists community_media_member_insert on storage.objects;
create policy community_media_member_insert on storage.objects
for insert to authenticated
with check(
  bucket_id='community-media'
  and (storage.foldername(name))[2]=(select auth.uid())::text
  and exists(
    select 1 from public.communities c
    where c.id::text=(storage.foldername(name))[1]
      and ((c.kind='group' and exists(select 1 from public.community_members cm
        where cm.community_id=c.id and cm.user_id=(select auth.uid())))
        or (c.kind='channel' and c.owner_id=(select auth.uid())))
  )
);

drop policy if exists community_media_author_delete on storage.objects;
create policy community_media_author_delete on storage.objects
for delete to authenticated
using(
  bucket_id='community-media'
  and ((storage.foldername(name))[2]=(select auth.uid())::text
    or exists(select 1 from public.communities c
      where c.id::text=(storage.foldername(name))[1] and c.owner_id=(select auth.uid())))
);
