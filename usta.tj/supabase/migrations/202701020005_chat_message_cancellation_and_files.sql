-- USTA v65: secure cancellation and private chat attachments.
alter table public.conversation_messages
  add column if not exists media_name text;

alter table public.community_posts
  add column if not exists media_names text[] not null default '{}';

grant delete on public.conversation_messages to authenticated;

drop policy if exists conversation_messages_sender_delete on public.conversation_messages;
create policy conversation_messages_sender_delete on public.conversation_messages
for delete to authenticated
using (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
      and not private.is_blocked_between(
        (select auth.uid()),
        case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
      )
  )
);

drop policy if exists chat_media_sender_delete on storage.objects;
create policy chat_media_sender_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'chat-media'
  and (storage.foldername(name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.conversations c
    where c.id::text = (storage.foldername(storage.objects.name))[1]
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
  )
);

drop policy if exists community_media_member_read on storage.objects;
create policy community_media_member_read on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'community-media'
  and exists (
    select 1 from public.communities c
    where c.id::text = (storage.foldername(storage.objects.name))[1]
      and (
        (split_part(storage.objects.name, '/', 3) like 'avatar-%' and c.visibility = 'public')
        or c.owner_id = (select auth.uid())
        or exists (
          select 1 from public.community_members cm
          where cm.community_id = c.id and cm.user_id = (select auth.uid())
        )
      )
  )
);

drop policy if exists community_media_member_insert on storage.objects;
create policy community_media_member_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'community-media'
  and (storage.foldername(storage.objects.name))[2] = (select auth.uid())::text
  and exists (
    select 1 from public.communities c
    where c.id::text = (storage.foldername(storage.objects.name))[1]
      and (
        (c.kind = 'group' and exists (
          select 1 from public.community_members cm
          where cm.community_id = c.id and cm.user_id = (select auth.uid())
        ))
        or c.owner_id = (select auth.uid())
      )
  )
);

drop policy if exists community_media_author_delete on storage.objects;
create policy community_media_author_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'community-media'
  and (
    (storage.foldername(storage.objects.name))[2] = (select auth.uid())::text
    or exists (
      select 1 from public.communities c
      where c.id::text = (storage.foldername(storage.objects.name))[1]
        and c.owner_id = (select auth.uid())
    )
  )
);

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg','image/png','image/webp',
  'video/mp4','video/webm','video/quicktime',
  'audio/webm','audio/mp4','audio/ogg','audio/mpeg',
  'application/pdf','text/plain','application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip','application/octet-stream'
]
where id in ('chat-media','community-media');
