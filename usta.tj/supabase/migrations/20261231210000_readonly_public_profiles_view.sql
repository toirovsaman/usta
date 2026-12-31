-- Restrict public profile view to read-only use.
-- The view intentionally exposes only public profile fields; it must never
-- be usable to insert, modify, or delete rows in public.profiles.
revoke all privileges on table public.public_profiles from public, anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;

-- Anonymous visitors do not need write privileges on profile records.
revoke insert, update, delete, truncate, references, trigger
on table public.profiles from public, anon;
