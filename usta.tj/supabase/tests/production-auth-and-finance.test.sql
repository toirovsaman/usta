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
  if not exists (
    select 1 from pg_class c
    where c.oid='public.public_profiles'::regclass
      and coalesce(c.reloptions, array[]::text[]) @> array['security_invoker=true']
  ) then raise exception 'public_profiles must use security_invoker'; end if;

  if has_table_privilege('anon','public.profiles','SELECT') then
    raise exception 'Anonymous role must not have table-wide profile SELECT';
  end if;
  if not has_column_privilege('anon','public.profiles','username','SELECT')
     or has_column_privilege('anon','public.profiles','email','SELECT') then
    raise exception 'Anonymous profile column grants are not restricted';
  end if;
end $$;
