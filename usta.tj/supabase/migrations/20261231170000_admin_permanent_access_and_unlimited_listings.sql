-- Give the authenticated administrator permanent USTA access and unlimited listings.
create or replace function public.prepare_listing()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  subscription_expiry timestamptz;
  free_listing_used boolean;
  paid_entitlement_active boolean;
  paid_payment_id uuid;
begin
  if new.user_id <> auth.uid() then
    raise exception 'Недопустимый владелец объявления';
  end if;

  if public.is_admin() then
    new.opening_type := 'admin';
    new.free_until := null;
    new.expires_at := 'infinity'::timestamptz;
    new.status := 'active';
    return new;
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
$function$;

update public.profiles
set subscription_type = 'usta_3_month',
    subscription_expires_at = 'infinity'::timestamptz
where role = 'admin' and is_blocked = false;
