-- Lock down callable functions: only intended RPCs are exposed to signed-in users.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.admin_set_blocked(uuid, boolean) to authenticated;
grant execute on function public.admin_set_listing_status(uuid, text) to authenticated;
grant execute on function public.admin_set_subscription(uuid, text, timestamptz) to authenticated;
grant execute on function public.create_auction_bid_order(text, uuid, uuid, integer, bigint, text) to authenticated;
grant execute on function public.create_listing_payment_order(text, uuid, text) to authenticated;
grant execute on function public.create_subscription_order(text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.get_or_create_conversation(uuid) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.pause_my_listing(uuid) to authenticated;
grant execute on function public.place_auction_bid(uuid, uuid, integer, bigint, uuid, text) to authenticated;
grant execute on function public.resume_my_listing(uuid) to authenticated;
grant execute on function public.settle_auction(uuid) to authenticated;

-- These functions are called only by trusted server-side processes or triggers.
grant execute on function public.confirm_paid_order(uuid) to service_role;
grant execute on function public.expire_subscriptions() to service_role;

-- Keep trigger function resolution deterministic.
alter function public.set_updated_at() set search_path = public;
