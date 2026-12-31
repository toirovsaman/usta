-- Restrict the anonymous Data API role to public read-only marketplace data.
-- RLS remains the row-level boundary; grants are an additional least-privilege layer.
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;

grant select on table
  public.listings,
  public.auction_events,
  public.auction_positions,
  public.subscription_plans,
  public.user_follows,
  public.public_profiles
to anon;
