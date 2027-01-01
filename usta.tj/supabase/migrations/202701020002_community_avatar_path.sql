-- USTA v58: community/group/channel profile photos with owner-only updates.
alter table public.communities add column if not exists avatar_path text;
grant update (avatar_path) on table public.communities to authenticated;
drop policy if exists "Community owners can update avatar path" on public.communities;
create policy "Community owners can update avatar path" on public.communities
for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Qualify the outer storage object path inside nested EXISTS subqueries.
drop policy if exists community_media_member_read on storage.objects;
create policy community_media_member_read on storage.objects for select to anon, authenticated
using (bucket_id='community-media' and exists (
  select 1 from public.communities c
  where c.id::text=(storage.foldername(storage.objects.name))[1]
    and (c.visibility='public' or c.owner_id=(select auth.uid()) or exists (
      select 1 from public.community_members cm where cm.community_id=c.id and cm.user_id=(select auth.uid())
    ))
));
drop policy if exists community_media_member_insert on storage.objects;
create policy community_media_member_insert on storage.objects for insert to authenticated
with check (
  bucket_id='community-media'
  and (storage.foldername(storage.objects.name))[2]=(select auth.uid())::text
  and exists (
    select 1 from public.communities c
    where c.id::text=(storage.foldername(storage.objects.name))[1]
      and ((c.kind='group' and exists (select 1 from public.community_members cm where cm.community_id=c.id and cm.user_id=(select auth.uid())))
        or (c.kind='channel' and c.owner_id=(select auth.uid())))
  )
);
drop policy if exists community_media_author_delete on storage.objects;
create policy community_media_author_delete on storage.objects for delete to authenticated
using (
  bucket_id='community-media'
  and ((storage.foldername(storage.objects.name))[2]=(select auth.uid())::text
    or exists (select 1 from public.communities c where c.id::text=(storage.foldername(storage.objects.name))[1] and c.owner_id=(select auth.uid())))
);
