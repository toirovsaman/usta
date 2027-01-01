-- USTA v60: username login and media attachments for direct and community messages.
create unique index if not exists profiles_username_lower_uidx
on public.profiles (lower(username))
where username is not null and btrim(username) <> '';

alter table public.conversation_messages
  add column if not exists media_path text,
  add column if not exists media_type text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

alter table public.community_posts
  add column if not exists media_types text[] not null default '{}',
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
 'chat-media','chat-media',false,104857600,
 array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime','audio/webm','audio/mp4','audio/ogg','audio/mpeg']
)
on conflict(id) do update set
 public=false,file_size_limit=104857600,
 allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists chat_media_participant_read on storage.objects;
create policy chat_media_participant_read on storage.objects
for select to authenticated using(
 bucket_id='chat-media'
 and exists(select 1 from public.conversations c
   where c.id::text=(storage.foldername(name))[1]
     and (c.buyer_id=(select auth.uid()) or c.seller_id=(select auth.uid())))
);

drop policy if exists chat_media_participant_insert on storage.objects;
create policy chat_media_participant_insert on storage.objects
for insert to authenticated with check(
 bucket_id='chat-media'
 and (storage.foldername(name))[2]=(select auth.uid())::text
 and exists(select 1 from public.conversations c
   where c.id::text=(storage.foldername(name))[1]
     and (c.buyer_id=(select auth.uid()) or c.seller_id=(select auth.uid())))
);

drop policy if exists chat_media_sender_delete on storage.objects;
create policy chat_media_sender_delete on storage.objects
for delete to authenticated using(
 bucket_id='chat-media'
 and (storage.foldername(name))[2]=(select auth.uid())::text
);

update storage.buckets set
 file_size_limit=104857600,
 allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime','audio/webm','audio/mp4','audio/ogg','audio/mpeg']
where id='community-media';
