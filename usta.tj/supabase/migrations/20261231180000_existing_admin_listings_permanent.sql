-- Make every existing administrator-owned listing permanent as well.
update public.listings
set opening_type = 'admin',
    free_until = null,
    expires_at = 'infinity'::timestamptz,
    status = case when status = 'pending_payment' then 'active' else status end
where user_id in (
  select id from public.profiles
  where role = 'admin' and is_blocked = false
)
and status <> 'blocked';
