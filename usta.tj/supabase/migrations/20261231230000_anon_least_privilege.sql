-- Restrict the anonymous Data API role to public read-only marketplace data.
-- RLS remains the row-level boundary; grants are an additional least-privilege layer.

-- The public profile projection contains only unblocked users. Use it in the
-- public listing policy so anonymous reads do not need access to private profiles.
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
