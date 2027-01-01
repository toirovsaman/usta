-- Allow subscribers to publish video stories from their phone gallery.
update storage.buckets
set public=true,
    file_size_limit=52428800,
    allowed_mime_types=array[
      'image/jpeg','image/png','image/webp',
      'video/mp4','video/webm','video/quicktime','video/x-m4v'
    ]
where id='usta-stories';

-- Match listing uploads with common Android/iOS gallery video MIME types.
update storage.buckets
set file_size_limit=52428800,
    allowed_mime_types=array[
      'image/jpeg','image/png','image/webp',
      'video/mp4','video/webm','video/quicktime','video/x-m4v'
    ]
where id='listing-photos';
