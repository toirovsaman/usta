-- Replace the SECURITY DEFINER view with a minimal, read-only public profile table.
-- This keeps public profile discovery while preventing the public API from
-- inheriting the full profiles table privileges or bypassing its RLS policies.
drop view if exists public.public_profiles;

create table public.public_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  username text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null
);

alter table public.public_profiles enable row level security;
revoke all privileges on table public.public_profiles from public, anon, authenticated;
grant select on table public.public_profiles to anon, authenticated;

create policy public_profiles_public_read
on public.public_profiles for select to anon, authenticated
using (true);

create or replace function private.sync_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(new.is_blocked, false) then
    delete from public.public_profiles where id = new.id;
  else
    insert into public.public_profiles(id, username, full_name, avatar_url, created_at)
    values(new.id, new.username, new.full_name, new.avatar_url, new.created_at)
    on conflict(id) do update
    set username = excluded.username,
        full_name = excluded.full_name,
        avatar_url = excluded.avatar_url,
        created_at = excluded.created_at;
  end if;
  return new;
end;
$function$;

revoke all on function private.sync_public_profile() from public, anon, authenticated;

drop trigger if exists sync_public_profile_after_change on public.profiles;
create trigger sync_public_profile_after_change
after insert or update of username, full_name, avatar_url, created_at, is_blocked
on public.profiles
for each row execute function private.sync_public_profile();

insert into public.public_profiles(id, username, full_name, avatar_url, created_at)
select id, username, full_name, avatar_url, created_at
from public.profiles
where coalesce(is_blocked, false) = false
on conflict(id) do update
set username = excluded.username,
    full_name = excluded.full_name,
    avatar_url = excluded.avatar_url,
    created_at = excluded.created_at;
