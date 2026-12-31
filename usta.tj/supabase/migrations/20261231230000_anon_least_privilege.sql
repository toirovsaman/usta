-- Restrict the anonymous Data API role to public read-only marketplace data.
-- RLS remains the row-level boundary; grants are an additional least-privilege layer.

-- Keep owner/admin listing policies on authenticated only. The anonymous role
-- must not need to execute is_admin() to read public active listings.
drop policy if exists listings_owner_read on public.listings;
create policy listings_owner_read on public.listings
for select to authenticated
using ((auth.uid() = user_id) or is_admin());

drop policy if exists listings_owner_insert on public.listings;
create policy listings_owner_insert on public.listings
for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists listings_owner_update on public.listings;
create policy listings_owner_update on public.listings
for update to authenticated
using ((auth.uid() = user_id) or is_admin())
with check ((auth.uid() = user_id) or is_admin());

drop policy if exists listings_owner_delete on public.listings;
create policy listings_owner_delete on public.listings
for delete to authenticated
using ((auth.uid() = user_id) or is_admin());

-- Public reads use only the projection table, which excludes blocked users.
drop policy if exists listings_public_active on public.listings;
create policy listings_public_active
on public.listings for select to anon, authenticated
using (
  status = 'active'
  and not is_paused
  and expires_at > now()
  and not private.is_blocked_between((select auth.uid()), user_id)
  and exists (
    select 1 from public.public_profiles pp
    where pp.id = listings.user_id
  )
);

revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
revoke select on table public.profiles from public, anon;

grant select on table
  public.listings,
  public.auction_events,
  public.auction_positions,
  public.subscription_plans,
  public.user_follows,
  public.public_profiles
to anon;
