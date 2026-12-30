-- USTA marketplace expansion: materials, services, goods/rentals and pause/resume.
-- Backwards-compatible: keeps existing listings columns and payment tables.

alter table public.listings
  add column if not exists section text not null default 'services'
    check (section in ('materials','services','goods')),
  add column if not exists subcategory text,
  add column if not exists listing_mode text not null default 'sale'
    check (listing_mode in ('sale','rent','service')),
  add column if not exists rental_period text
    check (rental_period is null or rental_period in ('hour','day','week','month')),
  add column if not exists is_paused boolean not null default false,
  add column if not exists paused_remaining_seconds bigint,
  add column if not exists paused_at timestamptz;

-- Legacy service listings remain visible in the Services section.
update public.listings
set section = 'services',
    listing_mode = case when kind = 'offer' then 'service' else 'sale' end
where section is null or section = 'services';

create index if not exists listings_marketplace_filter_idx
  on public.listings(section, cat, status, is_paused, created_at desc);

drop policy if exists "listings_public_active" on public.listings;
create policy "listings_public_active" on public.listings
for select using (
  status = 'active'
  and not is_paused
  and expires_at > now()
  and not exists (
    select 1 from public.profiles p
    where p.id = listings.user_id and p.is_blocked
  )
);

create or replace function public.protect_listing_server_fields()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.status is distinct from old.status
      or new.opening_type is distinct from old.opening_type
      or new.free_until is distinct from old.free_until
      or (new.expires_at is distinct from old.expires_at
          and not (old.is_paused = true and new.is_paused = false))
    then
      raise exception 'Системные поля объявления изменяются только сервером';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.pause_my_listing(p_listing_id uuid)
returns table (remaining_seconds bigint, paused boolean)
language plpgsql security definer set search_path = public as $$
declare
  v_listing public.listings%rowtype;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select * into v_listing
  from public.listings
  where id = p_listing_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Объявление не найдено'; end if;
  if v_listing.is_paused then
    return query select coalesce(v_listing.paused_remaining_seconds,0), true;
    return;
  end if;
  if v_listing.status <> 'active' or v_listing.expires_at is null or v_listing.expires_at <= now() then
    raise exception 'Нельзя поставить на паузу завершённое объявление';
  end if;
  update public.listings
  set is_paused = true,
      paused_at = now(),
      paused_remaining_seconds = greatest(0, floor(extract(epoch from (expires_at - now())))::bigint)
  where id = p_listing_id;
  return query
    select greatest(0, floor(extract(epoch from (v_listing.expires_at - now())))::bigint), true;
end;
$$;

create or replace function public.resume_my_listing(p_listing_id uuid)
returns table (remaining_seconds bigint, paused boolean, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_listing public.listings%rowtype;
  v_new_expiry timestamptz;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select * into v_listing
  from public.listings
  where id = p_listing_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Объявление не найдено'; end if;
  if not v_listing.is_paused then
    return query select greatest(0, floor(extract(epoch from (v_listing.expires_at - now())))::bigint), false, v_listing.expires_at;
    return;
  end if;
  if coalesce(v_listing.paused_remaining_seconds,0) <= 0 then
    raise exception 'Срок объявления закончился. Продлите его';
  end if;
  v_new_expiry := now() + make_interval(secs => v_listing.paused_remaining_seconds::double precision);
  update public.listings
  set is_paused = false,
      paused_at = null,
      expires_at = v_new_expiry,
      paused_remaining_seconds = null
  where id = p_listing_id;
  return query select v_listing.paused_remaining_seconds, false, v_new_expiry;
end;
$$;

revoke all on function public.pause_my_listing(uuid) from public;
revoke all on function public.resume_my_listing(uuid) from public;
grant execute on function public.pause_my_listing(uuid) to authenticated;
grant execute on function public.resume_my_listing(uuid) to authenticated;

