-- Run in a dedicated Supabase test database.
-- This file verifies financial invariants and server-side protections.

do $$ begin
  if (select amount_minor from public.subscription_plans where code='usta_3_month') <> 10000 then
    raise exception 'Subscription plan must be 10000 minor units';
  end if;
end $$;

do $$ begin
  if exists (
    select 1 from pg_policies
    where schemaname='public'
      and tablename='profiles'
      and policyname='profiles_update_own_safe'
      and qual is null
  ) then raise exception 'Unsafe profile policy detected';
  end if;
end $$;

do $$ begin
  if has_table_privilege('anon','public.public_profiles','INSERT')
     or has_table_privilege('anon','public.public_profiles','UPDATE')
     or has_table_privilege('anon','public.public_profiles','DELETE') then
    raise exception 'Anonymous profile view must be read-only';
  end if;
  if has_table_privilege('authenticated','public.public_profiles','INSERT')
     or has_table_privilege('authenticated','public.public_profiles','UPDATE')
     or has_table_privilege('authenticated','public.public_profiles','DELETE') then
    raise exception 'Authenticated profile view must be read-only';
  end if;
end $$;

do $$ begin
  if (select relkind from pg_class where oid='public.public_profiles'::regclass) <> 'r' then
    raise exception 'public_profiles must be a table, not a view';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.public_profiles'::regclass) then
    raise exception 'public_profiles must have RLS enabled';
  end if;
  if not has_table_privilege('anon','public.public_profiles','SELECT')
     or has_table_privilege('anon','public.public_profiles','INSERT')
     or has_table_privilege('anon','public.public_profiles','UPDATE')
     or has_table_privilege('anon','public.public_profiles','DELETE') then
    raise exception 'Public profile table must be read-only for anon';
  end if;
  if has_table_privilege('authenticated','public.public_profiles','INSERT')
     or has_table_privilege('authenticated','public.public_profiles','UPDATE')
     or has_table_privilege('authenticated','public.public_profiles','DELETE') then
    raise exception 'Public profile table must be read-only for authenticated';
  end if;
end $$;

do $$ begin
  if has_table_privilege('anon','public.payment_orders','SELECT')
     or has_table_privilege('anon','public.payment_orders','INSERT')
     or has_table_privilege('anon','public.payment_transactions','SELECT')
     or has_table_privilege('anon','public.payment_webhook_events','SELECT')
     or has_table_privilege('anon','public.user_subscriptions','SELECT')
     or has_table_privilege('anon','public.profiles','SELECT') then
    raise exception 'Anonymous role must not access private account or payment tables';
  end if;
  if not has_table_privilege('anon','public.listings','SELECT')
     or not has_table_privilege('anon','public.public_profiles','SELECT')
     or has_table_privilege('anon','public.listings','INSERT')
     or has_table_privilege('anon','public.listings','UPDATE')
     or has_table_privilege('anon','public.listings','DELETE') then
    raise exception 'Anonymous marketplace access must be read-only';
  end if;
  if not has_table_privilege('authenticated','public.payment_orders','SELECT') then
    raise exception 'Authenticated users must retain owner-scoped payment order reads';
  end if;
end $$;
