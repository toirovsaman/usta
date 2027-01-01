-- Stable public listing IDs, listing analytics and reports.
create sequence if not exists public.listing_public_id_seq
  as bigint
  minvalue 1000000000
  maxvalue 9999999999
  start with 1000000000
  increment by 1
  no cycle;

alter table public.listings
  add column if not exists public_id bigint,
  add column if not exists view_count bigint not null default 0;

alter table public.listings
  alter column public_id set default nextval('public.listing_public_id_seq');
grant usage, select on sequence public.listing_public_id_seq to authenticated;

update public.listings
set public_id = nextval('public.listing_public_id_seq')
where public_id is null;

create unique index if not exists listings_public_id_uidx
  on public.listings(public_id);

alter table public.listings
  alter column public_id set not null;

alter table public.listings
  add constraint listings_public_id_range_check
  check (public_id between 1000000000 and 9999999999);

create table if not exists public.listing_views (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  visitor_key text not null check (length(visitor_key) between 20 and 100),
  created_at timestamptz not null default now(),
  unique(listing_id, visitor_key)
);

alter table public.listing_views enable row level security;
revoke all on public.listing_views from public, anon, authenticated;
grant insert on public.listing_views to anon, authenticated;
grant select on public.listing_views to authenticated;

drop policy if exists listing_views_public_insert on public.listing_views;
create policy listing_views_public_insert
  on public.listing_views for insert to anon, authenticated
  with check (length(visitor_key) between 20 and 100);

drop policy if exists listing_views_owner_read on public.listing_views;
create policy listing_views_owner_read
  on public.listing_views for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_views.listing_id
        and l.user_id = (select auth.uid())
    )
    or public.is_admin()
  );

create or replace function public.increment_listing_view_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.listings
  set view_count = view_count + 1
  where id = new.listing_id;
  return new;
end;
$$;

revoke all on function public.increment_listing_view_count() from public, anon, authenticated;
drop trigger if exists listing_views_increment_count on public.listing_views;
create trigger listing_views_increment_count
after insert on public.listing_views
for each row execute function public.increment_listing_view_count();

create table if not exists public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam','fraud','wrong_info','prohibited','other')),
  details text,
  created_at timestamptz not null default now(),
  unique(listing_id, reporter_id)
);

alter table public.listing_reports enable row level security;
revoke all on public.listing_reports from public, anon, authenticated;
grant insert on public.listing_reports to authenticated;
grant select on public.listing_reports to authenticated;

drop policy if exists listing_reports_owner_insert on public.listing_reports;
create policy listing_reports_owner_insert
  on public.listing_reports for insert to authenticated
  with check ((select auth.uid()) = reporter_id);

drop policy if exists listing_reports_admin_read on public.listing_reports;
create policy listing_reports_admin_read
  on public.listing_reports for select to authenticated
  using (public.is_admin());

create or replace function public.touch_listing_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if to_jsonb(new) - 'view_count' is distinct from to_jsonb(old) - 'view_count' then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;

drop trigger if exists listings_touch_updated_at on public.listings;
create trigger listings_touch_updated_at
before update on public.listings
for each row execute function public.touch_listing_updated_at();

grant select (public_id, view_count, created_at, updated_at) on public.listings to anon, authenticated;
