-- Persist Instagram-style positioning for every listing photo/video.
alter table public.listings
  add column if not exists photo_positions jsonb not null default '[]'::jsonb;

comment on column public.listings.photo_positions is
  'Per-media x/y offsets as percentages of the 9:16 listing media frame; index matches photo_urls.';
