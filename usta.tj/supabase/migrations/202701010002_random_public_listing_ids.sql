-- Random unique 10-digit public IDs (example format: 6474855858).
create or replace function public.generate_listing_public_id()
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  candidate bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  loop
    candidate := floor(random() * 9000000000)::bigint + 1000000000;
    if not exists (select 1 from public.listings where public_id = candidate) then
      return candidate;
    end if;
  end loop;
end;
$$;

revoke all on function public.generate_listing_public_id() from public;
grant execute on function public.generate_listing_public_id() to authenticated;

alter table public.listings alter column public_id drop default;

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/webm']
where id = 'listing-photos';

alter table public.listings
alter column public_id set default public.generate_listing_public_id();

do $$
declare
  row_item record;
begin
  for row_item in select id from public.listings order by created_at, id loop
    update public.listings
    set public_id = public.generate_listing_public_id()
    where id = row_item.id;
  end loop;
end;
$$;
