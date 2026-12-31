-- USTA: preserve admin pause/resume and replace fixed auction slots with an unlimited amount-ranked board.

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
    return query select v_listing.paused_remaining_seconds, true;
    return;
  end if;
  if v_listing.status <> 'active' or v_listing.expires_at is null or v_listing.expires_at <= now() then
    raise exception 'Нельзя поставить на паузу завершённое объявление';
  end if;

  if v_listing.opening_type = 'admin' or v_listing.expires_at = 'infinity'::timestamptz then
    update public.listings
    set is_paused = true, paused_at = now(), paused_remaining_seconds = null
    where id = p_listing_id;
    return query select null::bigint, true;
    return;
  end if;

  update public.listings
  set is_paused = true,
      paused_at = now(),
      paused_remaining_seconds = case
        when opening_type = 'subscription' then null
        else greatest(0, floor(extract(epoch from (expires_at - now())))::bigint)
      end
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
    return query select v_listing.paused_remaining_seconds, false, v_listing.expires_at;
    return;
  end if;

  if v_listing.opening_type = 'admin' or v_listing.expires_at = 'infinity'::timestamptz then
    update public.listings
    set is_paused = false, paused_at = null, paused_remaining_seconds = null,
        expires_at = 'infinity'::timestamptz
    where id = p_listing_id;
    return query select null::bigint, false, 'infinity'::timestamptz;
    return;
  end if;

  if v_listing.opening_type = 'subscription' then
    if v_listing.expires_at is null or v_listing.expires_at <= now() then
      raise exception 'Подписка закончилась. Продлите подписку, чтобы возобновить объявление';
    end if;
    v_new_expiry := v_listing.expires_at;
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
  set is_paused = false, paused_at = null, expires_at = v_new_expiry,
      paused_remaining_seconds = null
  where id = p_listing_id;
  return query select v_listing.paused_remaining_seconds, false, v_new_expiry;
end;
$$;

revoke all on function public.pause_my_listing(uuid) from public, anon;
revoke all on function public.resume_my_listing(uuid) from public, anon;
grant execute on function public.pause_my_listing(uuid) to authenticated;
grant execute on function public.resume_my_listing(uuid) to authenticated;

-- The position field remains for backwards compatibility, but every new bid stores 1.
-- The visible rank is calculated from paid amount and is not limited to 100 slots.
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
  if p_amount_minor < 100 then raise exception 'Минимальная ставка — 1 сомони'; end if;
  if p_position <> 1 then raise exception 'Позиция рассчитывается автоматически'; end if;

  select * into v_event from public.auction_events where id=p_event_id;
  if not found or v_event.status <> 'active' or now() not between v_event.starts_at and v_event.ends_at then
    raise exception 'Продвижение сейчас не принимает ставки';
  end if;
  select user_id into v_owner from public.listings
  where id=p_listing_id and status='active' and not is_paused
    and (expires_at is null or expires_at > now());
  if v_owner is null or v_owner <> auth.uid() then
    raise exception 'Можно продвигать только своё активное объявление';
  end if;

  select * into v_existing
  from public.payment_orders
  where user_id=auth.uid() and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.purpose <> 'auction_bid'
      or v_existing.provider <> p_provider
      or v_existing.amount_minor <> p_amount_minor
      or coalesce(v_existing.provider_payload->>'event_id','') <> p_event_id::text
      or coalesce(v_existing.provider_payload->>'listing_id','') <> p_listing_id::text
    then raise exception 'Ключ идемпотентности относится к другому платежу'; end if;
    return v_existing.id;
  end if;

  insert into public.payment_orders(
    user_id,purpose,provider,amount_minor,currency,idempotency_key,provider_payload,expires_at
  )
  values(
    auth.uid(),'auction_bid',p_provider,p_amount_minor,'TJS',p_idempotency_key,
    jsonb_build_object('event_id',p_event_id,'listing_id',p_listing_id,'position',1),
    now()+interval '30 minutes'
  )
  on conflict(user_id,idempotency_key) do update set updated_at=now()
  returning id into v_order;
  return v_order;
end;
$$;

revoke all on function public.create_auction_bid_order(text,uuid,uuid,integer,bigint,text) from public, anon;
grant execute on function public.create_auction_bid_order(text,uuid,uuid,integer,bigint,text) to authenticated;

create or replace function public.confirm_paid_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare
  v_order public.payment_orders%rowtype;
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
    values(v_order.user_id,v_plan.code,'active',now(),now()+make_interval(months=>3),p_order_id)
    on conflict(payment_order_id) do update
    set status='active',
        expires_at=greatest(public.user_subscriptions.expires_at,now()+make_interval(months=>3)),
        updated_at=now();
    update public.profiles
    set subscription_type='usta_3_month',
        subscription_expires_at=(select expires_at from public.user_subscriptions where payment_order_id=p_order_id)
    where id=v_order.user_id;
  elsif v_order.purpose='listing_opening' then
    update public.listings
    set status='active',opening_type='paid',free_until=now()+interval '7 days',
        expires_at=now()+interval '7 days',updated_at=now()
    where user_id=v_order.user_id
      and id=coalesce((v_order.provider_payload->>'listing_id')::uuid,'00000000-0000-0000-0000-000000000000');
  elsif v_order.purpose='auction_bid' then
    if not exists(
      select 1 from public.auction_events e
      where e.id=(v_order.provider_payload->>'event_id')::uuid
        and e.status='active' and now() between e.starts_at and e.ends_at
    ) then raise exception 'Продвижение сейчас не принимает ставки'; end if;
    if not exists(
      select 1 from public.listings l
      where l.id=(v_order.provider_payload->>'listing_id')::uuid
        and l.user_id=v_order.user_id and l.status='active' and not l.is_paused
    ) then raise exception 'Активное объявление не найдено'; end if;

    insert into public.auction_bids(
      event_id,user_id,listing_id,position,amount_minor,payment_order_id,status
    )
    values(
      (v_order.provider_payload->>'event_id')::uuid,
      v_order.user_id,
      (v_order.provider_payload->>'listing_id')::uuid,
      1,
      v_order.amount_minor,
      p_order_id,
      'paid'
    )
    on conflict(event_id,listing_id) do update
    set position=1,
        amount_minor=excluded.amount_minor,
        payment_order_id=excluded.payment_order_id,
        status='paid',
        updated_at=now()
    where public.auction_bids.status in ('pending','paid','won','lost','refunded','cancelled');
  end if;
end;
$$;

revoke execute on function public.confirm_paid_order(uuid) from public, anon, authenticated;
grant execute on function public.confirm_paid_order(uuid) to service_role;

create or replace function public.settle_auction(p_event_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare
  v_event public.auction_events%rowtype;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'Доступ запрещён'; end if;
  select * into v_event from public.auction_events where id=p_event_id for update;
  if not found then raise exception 'Аукцион не найден'; end if;
  if v_event.status='settled' then return; end if;
  if now() < v_event.ends_at then raise exception 'Продвижение ещё не завершено'; end if;

  update public.auction_bids
  set status='won',updated_at=now()
  where event_id=p_event_id and status='paid';

  update public.auction_events
  set status='settled',settled_at=now()
  where id=p_event_id;
end;
$$;

revoke all on function public.settle_auction(uuid) from public, anon;
grant execute on function public.settle_auction(uuid) to authenticated, service_role;

do $$
begin
  begin
    alter publication supabase_realtime add table public.auction_public_bids;
  exception when duplicate_object then null;
  end;
end;
$$;
