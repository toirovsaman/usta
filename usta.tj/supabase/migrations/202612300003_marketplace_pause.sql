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
  if auth.uid() is not null and not public.is_admin() and pg_trigger_depth() = 1 then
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
      -- Subscription time keeps running during a pause. Only free/weekly
      -- listing time is preserved and resumed later.
      paused_remaining_seconds = case
        when opening_type = 'subscription' then null
        else greatest(0, floor(extract(epoch from (expires_at - now())))::bigint)
      end
  where id = p_listing_id;
  return query
    select case when v_listing.opening_type = 'subscription'
      then greatest(0, floor(extract(epoch from (v_listing.expires_at - now())))::bigint)
      else greatest(0, floor(extract(epoch from (v_listing.expires_at - now())))::bigint)
    end, true;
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
  if v_listing.opening_type = 'subscription' then
    if v_listing.expires_at is null or v_listing.expires_at <= now() then
      raise exception 'Подписка закончилась. Продлите подписку, чтобы возобновить объявление';
    end if;
    v_new_expiry := v_listing.expires_at; -- subscription calendar is never paused
    update public.listings
    set is_paused = false, paused_at = null, paused_remaining_seconds = null
    where id = p_listing_id;
    return query select greatest(0, floor(extract(epoch from (v_new_expiry - now())))::bigint), false, v_new_expiry;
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


-- A paid 3-month subscription keeps subscription listings active for the full
-- subscription period; pausing an individual listing does not pause the plan.
create or replace function public.prepare_listing()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  subscription_expiry timestamptz;
  free_listing_used boolean;
  paid_entitlement_active boolean;
  paid_payment_id uuid;
begin
  if new.user_id <> auth.uid() then
    raise exception 'Недопустимый владелец объявления';
  end if;

  select p.subscription_expires_at, p.free_listing_used
    into subscription_expiry, free_listing_used
  from public.profiles p
  where p.id = auth.uid() and p.is_blocked = false;

  if subscription_expiry > now() then
    new.opening_type := 'subscription';
    new.free_until := null;
    new.expires_at := subscription_expiry;
  elsif not coalesce(free_listing_used, false) then
    new.opening_type := 'free';
    new.free_until := now() + interval '7 days';
    new.expires_at := new.free_until;
    update public.profiles set free_listing_used = true where id = auth.uid();
  else
    select id into paid_payment_id
    from public.payments
    where user_id = auth.uid()
      and status = 'completed'
      and purpose = 'listing_opening_7_days'
      and amount >= 10
    order by created_at
    limit 1;

    select exists (
      select 1 from public.payments
      where user_id = auth.uid()
        and status = 'completed'
        and purpose = 'listing_opening_7_days'
        and amount >= 10
    ) into paid_entitlement_active;

    if not coalesce(paid_entitlement_active, false) then
      -- Save the draft first; the owner can then pay the weekly publication fee.
      new.opening_type := 'none';
      new.free_until := null;
      new.expires_at := null;
      new.status := 'pending_payment';
      return new;
    end if;
    new.opening_type := 'paid';
    new.free_until := now() + interval '7 days';
    new.expires_at := new.free_until;
    update public.payments set status = 'consumed', updated_at = now() where id = paid_payment_id;
  end if;

  new.status := 'active';
  return new;
end;
$$;


-- When a user buys the 3-month plan, publish any saved drafts that were waiting
-- for the weekly fee. The listing expiry follows the subscription expiry.
create or replace function public.activate_pending_listings_for_subscription()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.subscription_expires_at is not null
     and new.subscription_expires_at > now()
     and new.subscription_expires_at is distinct from old.subscription_expires_at then
    update public.listings
    set status='active',
        opening_type='subscription',
        free_until=null,
        expires_at=new.subscription_expires_at,
        updated_at=now()
    where user_id=new.id and status='pending_payment';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_activate_pending_listings on public.profiles;
create trigger profiles_activate_pending_listings
after update of subscription_expires_at on public.profiles
for each row execute function public.activate_pending_listings_for_subscription();

