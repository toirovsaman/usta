-- Make public profile lookup an invoker-rights, read-only view.
-- Public profile discovery runs through a dedicated anonymous client. The
-- authenticated client continues to read a user's own full profile under RLS.
alter view public.public_profiles set (security_invoker = true);

drop policy if exists profiles_public_read_anon on public.profiles;
create policy profiles_public_read_anon
on public.profiles for select to anon
using (coalesce(is_blocked, false) = false);

-- An anonymous client may read only fields exposed by public_profiles.
revoke select on table public.profiles from public, anon;
grant select (id, username, full_name, avatar_url, created_at)
on table public.profiles to anon;
grant select on table public.public_profiles to anon, authenticated;
