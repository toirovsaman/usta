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
