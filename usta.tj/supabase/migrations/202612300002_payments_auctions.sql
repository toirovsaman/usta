create table if not exists public.subscription_plans (
  code text primary key,
  title text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null default 'TJS',
  duration_days integer not null check (duration_days > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.subscription_plans(code,title,amount_minor,currency,duration_days)
values ('usta_3_month','USTA Subscription',10000,'TJS',90)
on conflict (code) do update
set title=excluded.title, amount_minor=excluded.amount_minor,
    currency=excluded.currency, duration_days=excluded.duration_days,
    updated_at=now();

create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  status text not null default 'pending' check (status in ('pending','active','expired','cancelled','refunded')),
  started_at timestamptz,
  expires_at timestamptz,
  payment_order_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (payment_order_id)
);

create table if not exists public.payment_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('listing_opening','subscription','auction_bid')),
  provider text not null check (provider in ('dc','eskhata','alif','visa')),
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null default 'TJS',
  status text not null default 'pending'
    check (status in ('pending','processing','paid','failed','cancelled','refunded')),
  idempotency_key text not null,
  provider_order_id text,
  provider_payload jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.payment_orders(id) on delete restrict,
  provider text not null,
  provider_transaction_id text,
  status text not null
    check (status in ('pending','processing','paid','failed','cancelled','refunded')),
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null default 'TJS',
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(order_id, provider_transaction_id, status)
);

create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  order_id uuid references public.payment_orders(id),
  signature_valid boolean not null default false,
  processed boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(provider, event_id)
);

create table if not exists public.auction_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft','active','settled','cancelled')),
  max_positions integer not null default 100 check (max_positions > 0),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

create table if not exists public.auction_positions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.auction_events(id) on delete cascade,
  position integer not null check (position between 1 and 100),
  listing_id uuid references public.listings(id) on delete set null,
  winning_bid_id uuid,
  status text not null default 'open' check (status in ('open','filled','settled','cancelled')),
  unique(event_id, position)
);

create table if not exists public.auction_bids (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.auction_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  position integer not null check (position between 1 and 100),
  amount_minor bigint not null check (amount_minor > 0),
  payment_order_id uuid references public.payment_orders(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','paid','won','lost','cancelled','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id, listing_id)
);

alter table public.user_subscriptions
  add constraint user_subscriptions_payment_order_fk
  foreign key (payment_order_id) references public.payment_orders(id) on delete restrict;

alter table public.auction_positions
  add constraint auction_positions_winning_bid_fk
  foreign key (winning_bid_id) references public.auction_bids(id) on delete set null;

alter table public.auction_bids
  add constraint auction_bids_payment_order_unique
  unique (payment_order_id);

alter table public.payment_orders enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.auction_events enable row level security;
alter table public.auction_positions enable row level security;
alter table public.auction_bids enable row level security;

create policy "plans_public_read" on public.subscription_plans for select using (active);
create policy "subscriptions_owner_read" on public.user_subscriptions for select using (auth.uid()=user_id or public.is_admin());
create policy "orders_owner_read" on public.payment_orders for select using (auth.uid()=user_id or public.is_admin());
create policy "transactions_owner_read" on public.payment_transactions for select using (
  exists(select 1 from public.payment_orders o where o.id=order_id and (o.user_id=auth.uid() or public.is_admin()))
);
create policy "auction_events_public_read" on public.auction_events for select using (status in ('active','settled'));
create policy "auction_positions_public_read" on public.auction_positions for select using (
  exists(select 1 from public.auction_events e where e.id=event_id and e.status in ('active','settled'))
);
create policy "auction_bids_owner_read" on public.auction_bids
  for select using (auth.uid()=user_id or public.is_admin());

create index if not exists payment_orders_user_created_idx on public.payment_orders(user_id,created_at desc);
create index if not exists payment_orders_status_idx on public.payment_orders(status,created_at desc);
create index if not exists payment_transactions_order_idx on public.payment_transactions(order_id,created_at desc);
create index if not exists user_subscriptions_user_status_idx on public.user_subscriptions(user_id,status,expires_at);
create index if not exists auction_bids_event_status_idx on public.auction_bids(event_id,status,amount_minor desc);

create or replace function public.create_subscription_order(p_provider text,p_idempotency_key text)
returns uuid language plpgsql security definer set search_path=public as $$
declare
  v_order uuid;
  v_existing public.payment_orders%rowtype;
  v_plan public.subscription_plans%rowtype;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  if p_provider not in ('dc','eskhata','alif','visa') then raise exception 'Провайдер недоступен'; end if;
  if p_idempotency_key is null or length(p_idempotency_key)<16 then raise exception 'Некорректный ключ идемпотентности'; end if;

  select * into v_plan from public.subscription_plans where code='usta_3_month' and active;
  if not found then raise exception 'Тариф недоступен'; end if;

  select * into v_existing
  from public.payment_orders
  where user_id=auth.uid() and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.purpose <> 'subscription'
      or v_existing.provider <> p_provider
      or v_existing.amount_minor <> v_plan.amount_minor
    then raise exception 'Ключ идемпотентности относится к другому платежу'; end if;
    return v_existing.id;
  end if;

  insert into public.payment_orders(user_id,purpose,provider,amount_minor,currency,idempotency_key,expires_at)
  values(auth.uid(),'subscription',p_provider,v_plan.amount_minor,v_plan.currency,p_idempotency_key,now()+interval '30 minutes')
  returning id into v_order;
  return v_order;
end;
$$;

create or replace function public.create_listing_payment_order(p_provider text,p_listing_id uuid,p_idempotency_key text)
returns uuid language plpgsql security definer set search_path=public as $$
declare
  v_order uuid;
  v_existing public.payment_orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  if p_provider not in ('dc','eskhata','alif','visa') then raise exception 'Провайдер недоступен'; end if;
  if not exists(select 1 from public.listings where id=p_listing_id and user_id=auth.uid()) then
    raise exception 'Объявление не найдено';
  end if;
  select * into v_existing
  from public.payment_orders
  where user_id=auth.uid() and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.purpose <> 'listing_opening'
      or v_existing.provider <> p_provider
      or v_existing.amount_minor <> 1000
      or coalesce(v_existing.provider_payload->>'listing_id','') <> p_listing_id::text
    then raise exception 'Ключ идемпотентности относится к другому платежу'; end if;
    return v_existing.id;
  end if;

  insert into public.payment_orders(user_id,purpose,provider,amount_minor,currency,idempotency_key,provider_payload,expires_at)
  values(auth.uid(),'listing_opening',p_provider,1000,'TJS',p_idempotency_key,
         jsonb_build_object('listing_id',p_listing_id),now()+interval '30 minutes')
  returning id into v_order;
  return v_order;
end;
$$;

grant execute on function public.create_subscription_order(text,text) to authenticated;
grant execute on function public.create_listing_payment_order(text,uuid,text) to authenticated;

create or replace function public.create_auction_bid_order(
  p_provider text,
  p_event_id uuid,
  p_listing_id uuid,
  p_position integer,
  p_amount_minor bigint,
  p_idempotency_key text
)
returns uuid language plpgsql security definer set search_path=public as $$
declare
  v_order uuid;
  v_event public.auction_events%rowtype;
  v_owner uuid;
  v_existing public.payment_orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  if p_provider not in ('dc','eskhata','alif','visa') then raise exception 'Провайдер недоступен'; end if;
  if p_amount_minor <= 0 then raise exception 'Некорректная сумма ставки'; end if;
  if p_position < 1 or p_position > 100 then raise exception 'Некорректная позиция'; end if;
  if exists(select 1 from public.auction_bids where event_id=p_event_id and listing_id=p_listing_id and status='paid') then
    raise exception 'Ставка уже оплачена';
  end if;
  select * into v_event from public.auction_events where id=p_event_id;
  if not found or v_event.status <> 'active' or now() not between v_event.starts_at and v_event.ends_at then
    raise exception 'Аукцион недоступен';
  end if;
  select user_id into v_owner from public.listings where id=p_listing_id;
  if v_owner is null or v_owner <> auth.uid() then raise exception 'Можно ставить только для своего объявления'; end if;
  select * into v_existing
  from public.payment_orders
  where user_id=auth.uid() and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.purpose <> 'auction_bid'
      or v_existing.provider <> p_provider
      or v_existing.amount_minor <> p_amount_minor
      or coalesce(v_existing.provider_payload->>'event_id','') <> p_event_id::text
      or coalesce(v_existing.provider_payload->>'listing_id','') <> p_listing_id::text
      or coalesce((v_existing.provider_payload->>'position')::integer,0) <> p_position
    then raise exception 'Ключ идемпотентности относится к другому платежу'; end if;
    return v_existing.id;
  end if;
  insert into public.payment_orders(
    user_id,purpose,provider,amount_minor,currency,idempotency_key,provider_payload,expires_at
  )
  values(
    auth.uid(),'auction_bid',p_provider,p_amount_minor,'TJS',p_idempotency_key,
    jsonb_build_object('event_id',p_event_id,'listing_id',p_listing_id,'position',p_position),
    now()+interval '30 minutes'
  )
  on conflict(user_id,idempotency_key) do update set updated_at=now()
  returning id into v_order;
  return v_order;
end;
$$;

create or replace function public.settle_auction(p_event_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare
  v_event public.auction_events%rowtype;
  v_bid record;
  v_position integer;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'Доступ запрещён'; end if;
  select * into v_event from public.auction_events where id=p_event_id for update;
  if not found then raise exception 'Аукцион не найден'; end if;
  if v_event.status='settled' then return; end if;
  if now() < v_event.ends_at then raise exception 'Аукцион ещё не завершён'; end if;

  update public.auction_positions set status='open', winning_bid_id=null
  where event_id=p_event_id;

  for v_position in 1..v_event.max_positions
  loop
    select b.* into v_bid
    from public.auction_bids b
    where b.event_id=p_event_id
      and b.status='paid'
      and b.position=v_position
    order by b.amount_minor desc, b.created_at asc
    limit 1;
    if found then
      update public.auction_positions
      set status='filled', winning_bid_id=v_bid.id
      where event_id=p_event_id and position=v_position;
      update public.auction_bids set status='won', updated_at=now() where id=v_bid.id;
    end if;
  end loop;

  update public.auction_bids
  set status='lost', updated_at=now()
  where event_id=p_event_id and status='paid';

  update public.auction_events set status='settled', settled_at=now() where id=p_event_id;
end;
$$;

grant execute on function public.create_auction_bid_order(text,uuid,uuid,integer,bigint,text) to authenticated;

create or replace function public.place_auction_bid(
  p_event_id uuid,
  p_listing_id uuid,
  p_position integer,
  p_amount_minor bigint,
  p_payment_order_id uuid,
  p_idempotency_key text
)
returns uuid language plpgsql security definer set search_path=public as $$
declare
  v_bid uuid;
  v_event public.auction_events%rowtype;
  v_owner uuid;
  v_order public.payment_orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select * into v_event from public.auction_events where id=p_event_id for update;
  if not found or v_event.status <> 'active' or now() not between v_event.starts_at and v_event.ends_at then
    raise exception 'Аукцион недоступен';
  end if;
  select user_id into v_owner from public.listings where id=p_listing_id;
  if v_owner is null or v_owner <> auth.uid() then raise exception 'Можно ставить только для своего объявления'; end if;
  if p_position < 1 or p_position > v_event.max_positions then raise exception 'Некорректная позиция'; end if;
  if p_amount_minor <= 0 then raise exception 'Некорректная сумма ставки'; end if;
  if exists(select 1 from public.auction_bids where event_id=p_event_id and listing_id=p_listing_id and status='paid') then
    raise exception 'Ставка уже оплачена';
  end if;
  if exists(select 1 from public.auction_bids where payment_order_id=p_payment_order_id) then
    raise exception 'Этот платеж уже использован для ставки';
  end if;
  select * into v_order
  from public.payment_orders
  where id=p_payment_order_id
    and user_id=auth.uid()
    and purpose='auction_bid'
    and status='paid';
  if not found then raise exception 'Оплата ставки не подтверждена'; end if;
  if v_order.amount_minor <> p_amount_minor then
    raise exception 'Сумма ставки не совпадает с подтверждённым платежом';
  end if;

  insert into public.auction_bids(
    event_id,user_id,listing_id,position,amount_minor,payment_order_id,status
  )
  values(p_event_id,auth.uid(),p_listing_id,p_position,p_amount_minor,p_payment_order_id,'paid')
  on conflict(event_id,listing_id) do update
  set position=excluded.position,
      amount_minor=excluded.amount_minor,
      payment_order_id=excluded.payment_order_id,
      status='paid',
      updated_at=now()
  where public.auction_bids.status='pending';

  select id into v_bid
  from public.auction_bids
  where event_id=p_event_id and listing_id=p_listing_id;
  return v_bid;
end;
$$;

create or replace function public.confirm_paid_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare
  v_order public.payment_orders%rowtype;
  v_listing uuid;
  v_plan public.subscription_plans%rowtype;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Доступ запрещён';
  end if;
  select * into v_order from public.payment_orders where id=p_order_id for update;
  if not found then raise exception 'Платёжный заказ не найден'; end if;
  if v_order.status='refunded' then
    update public.user_subscriptions set status='refunded', updated_at=now() where payment_order_id=p_order_id;
    update public.profiles p set subscription_type='none', subscription_expires_at=null
    where p.id=v_order.user_id and exists(select 1 from public.user_subscriptions s where s.payment_order_id=p_order_id);
    update public.auction_bids set status='refunded', updated_at=now() where payment_order_id=p_order_id;
    update public.listings set status='hidden', updated_at=now()
    where user_id=v_order.user_id
      and id=coalesce((v_order.provider_payload->>'listing_id')::uuid,'00000000-0000-0000-0000-000000000000');
    return;
  end if;
  if v_order.status='paid' then return; end if;

  update public.payment_orders
  set status='paid', paid_at=coalesce(paid_at,now()), updated_at=now()
  where id=p_order_id;

  if v_order.purpose='subscription' then
    select * into v_plan from public.subscription_plans where code='usta_3_month' and active;
    insert into public.user_subscriptions(
      user_id,plan_code,status,started_at,expires_at,payment_order_id
    )
    values(
      v_order.user_id,v_plan.code,'active',now(),now()+make_interval(months=>3),p_order_id
    )
    on conflict(payment_order_id) do update
    set status='active', expires_at=greatest(public.user_subscriptions.expires_at,now()+make_interval(months=>3)),
        updated_at=now();
    update public.profiles
    set subscription_type='usta_3_month',
        subscription_expires_at=(
          select expires_at from public.user_subscriptions where payment_order_id=p_order_id
        )
    where id=v_order.user_id;
  elsif v_order.purpose='listing_opening' then
    update public.listings
    set status='active', opening_type='paid', free_until=now()+interval '7 days', expires_at=now()+interval '7 days', updated_at=now()
    where user_id=v_order.user_id
      and id=coalesce((v_order.provider_payload->>'listing_id')::uuid, '00000000-0000-0000-0000-000000000000');
  elsif v_order.purpose='auction_bid' then
    if not exists(
      select 1 from public.auction_events e
      where e.id=(v_order.provider_payload->>'event_id')::uuid
        and e.status='active'
        and now() between e.starts_at and e.ends_at
    ) then raise exception 'Аукцион недоступен'; end if;
    if not exists(
      select 1 from public.listings l
      where l.id=(v_order.provider_payload->>'listing_id')::uuid
        and l.user_id=v_order.user_id
    ) then raise exception 'Объявление не найдено'; end if;
    insert into public.auction_bids(
      event_id,user_id,listing_id,position,amount_minor,payment_order_id,status
    )
    values(
      (v_order.provider_payload->>'event_id')::uuid,
      v_order.user_id,
      (v_order.provider_payload->>'listing_id')::uuid,
      (v_order.provider_payload->>'position')::integer,
      v_order.amount_minor,
      p_order_id,
      'paid'
    )
    on conflict(event_id,listing_id) do update
    set position=excluded.position,
        amount_minor=excluded.amount_minor,
        payment_order_id=excluded.payment_order_id,
        status='paid',
        updated_at=now()
    where public.auction_bids.status='pending';
  end if;
end;
$$;

create or replace function public.expire_subscriptions()
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.user_subscriptions
  set status='expired',updated_at=now()
  where status='active' and expires_at<=now();
  update public.profiles p
  set subscription_type='none',subscription_expires_at=null
  where p.subscription_expires_at<=now()
    and p.subscription_type='usta_3_month';
end;
$$;

grant execute on function public.place_auction_bid(uuid,uuid,integer,bigint,uuid,text) to authenticated;

do $$
begin
  begin
    alter publication supabase_realtime add table public.payment_orders;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.user_subscriptions;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.auction_bids;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.auction_positions;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.listings;
  exception when duplicate_object then null;
  end;
end;
$$;

revoke execute on function public.confirm_paid_order(uuid) from public;
revoke execute on function public.confirm_paid_order(uuid) from authenticated;
revoke execute on function public.expire_subscriptions() from public;
revoke execute on function public.expire_subscriptions() from authenticated;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path=auth, public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Требуется авторизация'; end if;
  delete from public.auction_bids where user_id=uid;
  delete from public.user_subscriptions where user_id=uid;
  delete from public.payment_transactions
  where order_id in (select id from public.payment_orders where user_id=uid);
  delete from public.payment_webhook_events
  where order_id in (select id from public.payment_orders where user_id=uid);
  delete from public.payment_orders where user_id=uid;
  delete from public.listings where user_id=uid;
  delete from public.payments where user_id=uid;
  delete from public.cookie_consents where user_id=uid;
  delete from public.profiles where id=uid;
  delete from auth.users where id=uid;
end;
$$;
