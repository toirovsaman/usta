create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text,
  full_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  subscription_type text not null default 'none',
  subscription_expires_at timestamptz,
  is_blocked boolean not null default false,
  free_listing_used boolean not null default false
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('need','offer')),
  cat text not null,
  title text not null,
  description text,
  price numeric,
  village text,
  name text,
  phone text,
  photo_url text,
  status text not null default 'active' check (status in ('active','hidden','blocked','pending_payment')),
  opening_type text not null default 'none',
  free_until timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text,
  provider_payment_id text,
  amount numeric(12,2),
  currency text default 'TJS',
  purpose text not null,
  status text not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cookie_consents (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  policy_version text not null,
  analytical boolean not null default false,
  marketing boolean not null default false,
  consented_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.payments enable row level security;
alter table public.cookie_consents enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_blocked = false
  );
$$;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  supplied_name text;
begin
  supplied_name := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email,''), '@', 1)
  );

  insert into public.profiles (
    id, email, username, full_name, avatar_url, role,
    subscription_type, subscription_expires_at, is_blocked
  ) values (
    new.id,
    lower(new.email),
    split_part(coalesce(new.email,''), '@', 1),
    supplied_name,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    case when lower(coalesce(new.email,'')) = 'stoirov407@gmail.com' then 'admin' else 'user' end,
    'none',
    null,
    false
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    role = case
      when lower(excluded.email) = 'stoirov407@gmail.com' then 'admin'
      when public.profiles.role = 'admin' then 'admin'
      else 'user'
    end,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
drop trigger if exists listings_updated_at on public.listings;
create trigger listings_updated_at before update on public.listings
for each row execute function public.set_updated_at();

create or replace function public.protect_listing_server_fields()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.status is distinct from old.status
      or new.opening_type is distinct from old.opening_type
      or new.free_until is distinct from old.free_until
      or new.expires_at is distinct from old.expires_at
    then
      raise exception 'Системные поля объявления изменяются только сервером';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_listing_server_fields on public.listings;
create trigger protect_listing_server_fields before update on public.listings
for each row execute function public.protect_listing_server_fields();

create or replace function public.prepare_listing()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  prior_count integer;
  subscription_active boolean;
  free_listing_used boolean;
  paid_entitlement_active boolean;
  paid_payment_id uuid;
begin
  if new.user_id <> auth.uid() then
    raise exception 'Недопустимый владелец объявления';
  end if;

  select count(*) into prior_count
  from public.listings
  where user_id = new.user_id;

  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and is_blocked = false
      and subscription_expires_at > now()
  ) into subscription_active;

  select p.free_listing_used into free_listing_used
  from public.profiles p
  where p.id = auth.uid();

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

  if subscription_active then
    new.opening_type := 'subscription';
    new.free_until := null;
  elsif not coalesce(free_listing_used, false) then
    new.opening_type := 'free';
    new.free_until := now() + interval '7 days';
    update public.profiles set free_listing_used = true where id = auth.uid();
  elsif paid_entitlement_active then
    new.opening_type := 'paid';
    new.free_until := now() + interval '7 days';
    update public.payments set status = 'consumed', updated_at = now() where id = paid_payment_id;
  else
    -- No fake or client-authoritative payment: paid openings require an admin
    -- or future payment provider to record a completed 7-day entitlement.
    raise exception 'Для следующего объявления требуется оплата 10 сомони или активная подписка';
  end if;

  new.status := 'active';
  new.expires_at := coalesce(new.free_until, now() + interval '7 days');
  return new;
end;
$$;

drop trigger if exists prepare_listing_on_insert on public.listings;
create trigger prepare_listing_on_insert
before insert on public.listings
for each row execute function public.prepare_listing();

-- Profiles
create policy "profiles_read_own" on public.profiles
for select using (auth.uid() = id or public.is_admin());
create policy "profiles_insert_own" on public.profiles
for insert with check (
  auth.uid() = id
  and role = 'user'
  and subscription_type = 'none'
  and subscription_expires_at is null
  and is_blocked = false
);
create policy "profiles_update_own_safe" on public.profiles
for update using (auth.uid() = id)
with check (
  auth.uid() = id
  and role = (select role from public.profiles where id = auth.uid())
  and subscription_type = (select subscription_type from public.profiles where id = auth.uid())
  and subscription_expires_at is not distinct from (select subscription_expires_at from public.profiles where id = auth.uid())
  and is_blocked = (select is_blocked from public.profiles where id = auth.uid())
  and free_listing_used = (select free_listing_used from public.profiles where id = auth.uid())
);

-- Listings
create policy "listings_public_active" on public.listings
for select using (
  status = 'active'
  and expires_at > now()
  and not exists (select 1 from public.profiles p where p.id = listings.user_id and p.is_blocked)
);
create policy "listings_owner_read" on public.listings
for select using (auth.uid() = user_id or public.is_admin());
create policy "listings_owner_insert" on public.listings
for insert with check (auth.uid() = user_id);
create policy "listings_owner_update" on public.listings
for update using (auth.uid() = user_id or public.is_admin())
with check (auth.uid() = user_id or public.is_admin());
create policy "listings_owner_delete" on public.listings
for delete using (auth.uid() = user_id or public.is_admin());

create policy "payments_owner_read" on public.payments
for select using (auth.uid() = user_id or public.is_admin());
create policy "payments_admin_write" on public.payments
for all using (public.is_admin()) with check (public.is_admin());

create policy "cookie_consent_owner" on public.cookie_consents
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.admin_set_blocked(target_id uuid, blocked boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Доступ запрещён'; end if;
  update public.profiles set is_blocked = blocked where id = target_id;
end;
$$;

create or replace function public.admin_set_subscription(target_id uuid, subscription_type text, expires_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Доступ запрещён'; end if;
  if subscription_type = 'usta_3_month' then
    expires_at := now() + interval '3 months';
  elsif subscription_type = 'none' then
    expires_at := null;
  elsif expires_at is null or expires_at <= now() then
    raise exception 'Укажите действительную дату окончания подписки';
  end if;
  update public.profiles
  set subscription_type = subscription_type, subscription_expires_at = expires_at
  where id = target_id;
end;
$$;

create or replace function public.admin_set_listing_status(target_id uuid, new_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Доступ запрещён'; end if;
  if new_status not in ('active','hidden','blocked','pending_payment') then
    raise exception 'Недопустимый статус объявления';
  end if;
  update public.listings set status = new_status where id = target_id;
end;
$$;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = auth, public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Требуется авторизация'; end if;
  delete from public.listings where user_id = uid;
  delete from public.payments where user_id = uid;
  delete from public.cookie_consents where user_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_set_blocked(uuid, boolean) to authenticated;
grant execute on function public.admin_set_subscription(uuid, text, timestamptz) to authenticated;
grant execute on function public.admin_set_listing_status(uuid, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
