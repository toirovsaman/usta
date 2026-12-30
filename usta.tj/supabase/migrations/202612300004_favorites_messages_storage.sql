-- USTA: saved listings, buyer/seller conversations, secure listing photo storage.
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, listing_id)
);
alter table public.favorites enable row level security;
drop policy if exists favorites_owner_read on public.favorites;
create policy favorites_owner_read on public.favorites for select using (auth.uid() = user_id);
drop policy if exists favorites_owner_insert on public.favorites;
create policy favorites_owner_insert on public.favorites for insert with check (auth.uid() = user_id);
drop policy if exists favorites_owner_delete on public.favorites;
create policy favorites_owner_delete on public.favorites for delete using (auth.uid() = user_id);
create index if not exists favorites_user_created_idx on public.favorites(user_id, created_at desc);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  listing_title text not null,
  listing_photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_buyer_not_seller check (buyer_id <> seller_id),
  unique(listing_id, buyer_id)
);
alter table public.conversations enable row level security;
drop policy if exists conversations_participant_read on public.conversations;
create policy conversations_participant_read on public.conversations
for select using (auth.uid() = buyer_id or auth.uid() = seller_id);

create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
alter table public.conversation_messages enable row level security;
drop policy if exists conversation_messages_participant_read on public.conversation_messages;
create policy conversation_messages_participant_read on public.conversation_messages
for select using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
);
drop policy if exists conversation_messages_participant_insert on public.conversation_messages;
create policy conversation_messages_participant_insert on public.conversation_messages
for insert with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
);
drop policy if exists conversation_messages_recipient_read_update on public.conversation_messages;
create policy conversation_messages_recipient_read_update on public.conversation_messages
for update using (
  sender_id <> auth.uid()
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
)
with check (
  sender_id <> auth.uid()
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
);
revoke update on public.conversation_messages from authenticated;
grant update(read_at) on public.conversation_messages to authenticated;
create index if not exists conversations_buyer_updated_idx on public.conversations(buyer_id, updated_at desc);
create index if not exists conversations_seller_updated_idx on public.conversations(seller_id, updated_at desc);
create index if not exists conversation_messages_thread_idx on public.conversation_messages(conversation_id, created_at);

create or replace function public.get_or_create_conversation(p_listing_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_seller_id uuid;
  v_listing_title text;
  v_listing_photo_url text;
  v_conversation_id uuid;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select user_id, title, photo_url into v_seller_id, v_listing_title, v_listing_photo_url
  from public.listings
  where id = p_listing_id
    and status = 'active'
    and not is_paused
    and expires_at > now();
  if v_seller_id is null then raise exception 'Объявление недоступно'; end if;
  if v_seller_id = auth.uid() then raise exception 'Нельзя написать самому себе'; end if;

  insert into public.conversations(listing_id, buyer_id, seller_id, listing_title, listing_photo_url)
  values (p_listing_id, auth.uid(), v_seller_id, v_listing_title, v_listing_photo_url)
  on conflict (listing_id, buyer_id) do update
    set updated_at = now()
  returning id into v_conversation_id;
  return v_conversation_id;
end;
$$;
revoke all on function public.get_or_create_conversation(uuid) from public;
grant execute on function public.get_or_create_conversation(uuid) to authenticated;

create or replace function public.touch_conversation_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;
drop trigger if exists conversation_message_touch on public.conversation_messages;
create trigger conversation_message_touch
after insert on public.conversation_messages
for each row execute function public.touch_conversation_on_message();

-- Public read; authenticated users may upload only into their own UUID folder.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists listing_photos_public_read on storage.objects;
create policy listing_photos_public_read on storage.objects
for select using (bucket_id = 'listing-photos');
drop policy if exists listing_photos_owner_insert on storage.objects;
create policy listing_photos_owner_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists listing_photos_owner_update on storage.objects;
create policy listing_photos_owner_update on storage.objects
for update to authenticated using (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
) with check (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists listing_photos_owner_delete on storage.objects;
create policy listing_photos_owner_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'listing-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);


do $$
begin
  begin
    alter publication supabase_realtime add table public.conversation_messages;
  exception when duplicate_object then null;
  end;
end;
$$;
