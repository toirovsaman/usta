-- Expose only a public aggregate count; never expose individual favorite rows.
create or replace function public.get_listing_like_count(p_listing_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::bigint
  from public.favorites
  where listing_id = p_listing_id;
$$;
revoke all on function public.get_listing_like_count(uuid) from public;
grant execute on function public.get_listing_like_count(uuid) to anon, authenticated;
