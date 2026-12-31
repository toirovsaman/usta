-- Anonymous visitors can evaluate the public listings policy; the helper always returns false without an authenticated uid.
grant usage on schema private to anon;
grant execute on function private.is_blocked_between(uuid, uuid) to anon;
