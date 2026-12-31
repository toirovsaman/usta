alter table public.listings
  add column if not exists photo_urls text[] not null default '{}';

update public.listings
set photo_urls = array[photo_url]
where photo_url is not null
  and (photo_urls is null or cardinality(photo_urls) = 0);
