-- Hide users who have blocked the current account from the marketplace.
drop policy if exists listings_public_active on public.listings;
create policy listings_public_active on public.listings
for select to anon, authenticated
using (
  status = 'active'
  and not is_paused
  and expires_at > now()
  and not private.is_blocked_between((select auth.uid()), user_id)
  and not exists (select 1 from public.profiles p where p.id = listings.user_id and p.is_blocked)
);
drop policy if exists user_blocks_insert_own on public.user_blocks;
create policy user_blocks_insert_own on public.user_blocks
for insert to authenticated
with check (blocker_id = (select auth.uid()) and blocked_id <> (select auth.uid()));
