-- USTA profile editing and public avatar storage.
create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null and btrim(username) <> '';

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('usta-avatars','usta-avatars',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update
set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists usta_avatars_storage_read on storage.objects;
create policy usta_avatars_storage_read on storage.objects
for select to anon,authenticated using(bucket_id='usta-avatars');

drop policy if exists usta_avatars_storage_insert on storage.objects;
create policy usta_avatars_storage_insert on storage.objects
for insert to authenticated
with check (
  bucket_id='usta-avatars'
  and (storage.foldername(name))[1]=(select auth.uid())::text
);

drop policy if exists usta_avatars_storage_update on storage.objects;
create policy usta_avatars_storage_update on storage.objects
for update to authenticated
using(bucket_id='usta-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check(bucket_id='usta-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists usta_avatars_storage_delete on storage.objects;
create policy usta_avatars_storage_delete on storage.objects
for delete to authenticated
using(bucket_id='usta-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
