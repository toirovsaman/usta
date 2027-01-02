-- USTA v87: optional audio tracks for Instagram-style stories.
alter table public.user_stories
  add column if not exists music_url text;

-- Story music is stored in the existing per-user usta-stories bucket.
update storage.buckets
set public=true,
    file_size_limit=52428800,
    allowed_mime_types=array[
      'image/jpeg','image/png','image/webp',
      'video/mp4','video/webm','video/quicktime','video/x-m4v',
      'audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/x-m4a'
    ]
where id='usta-stories';
