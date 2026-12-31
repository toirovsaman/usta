-- USTA: user blocking and conversation access enforcement.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon;

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, public;
grant select, insert, delete on public.user_blocks to authenticated;

create policy user_blocks_read_own on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy user_blocks_insert_own on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()) and blocked_id <> (select auth.uid()));
create policy user_blocks_delete_own on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

create or replace function private.is_blocked_between(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.uid()) in (p_a, p_b)
    and exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = p_a and b.blocked_id = p_b)
         or (b.blocker_id = p_b and b.blocked_id = p_a)
    );
$$;
revoke all on function private.is_blocked_between(uuid, uuid) from public;
grant execute on function private.is_blocked_between(uuid, uuid) to authenticated, anon;

drop policy if exists listings_public_active on public.listings;
create policy listings_public_active on public.listings
for select to anon, authenticated
using (
  status = 'active' and not is_paused and expires_at > now()
  and not private.is_blocked_between((select auth.uid()), user_id)
  and not exists (select 1 from public.profiles p where p.id = listings.user_id and p.is_blocked)
);

drop policy if exists conversations_participant_read on public.conversations;
create policy conversations_participant_read on public.conversations
for select to authenticated
using (
  (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()))
  and not private.is_blocked_between(
    (select auth.uid()),
    case when buyer_id = (select auth.uid()) then seller_id else buyer_id end
  )
);

drop policy if exists conversation_messages_participant_read on public.conversation_messages;
create policy conversation_messages_participant_read on public.conversation_messages
for select to authenticated
using (exists (
  select 1 from public.conversations c
  where c.id = conversation_messages.conversation_id
    and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
    and not private.is_blocked_between(
      (select auth.uid()),
      case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
    )
));

drop policy if exists conversation_messages_participant_insert on public.conversation_messages;
create policy conversation_messages_participant_insert on public.conversation_messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
      and not private.is_blocked_between(
        (select auth.uid()),
        case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
      )
  )
);

drop policy if exists conversation_messages_recipient_read_update on public.conversation_messages;
create policy conversation_messages_recipient_read_update on public.conversation_messages
for update to authenticated
using (
  sender_id <> (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
      and not private.is_blocked_between(
        (select auth.uid()),
        case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
      )
  )
)
with check (
  sender_id <> (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
      and not private.is_blocked_between(
        (select auth.uid()),
        case when c.buyer_id = (select auth.uid()) then c.seller_id else c.buyer_id end
      )
  )
);

create or replace function public.get_or_create_conversation(p_listing_id uuid)
returns uuid language plpgsql security definer set search_path = 'public'
as $function$
declare
  v_seller_id uuid;
  v_listing_title text;
  v_listing_photo_url text;
  v_conversation_id uuid;
begin
  if auth.uid() is null then raise exception 'Требуется авторизация'; end if;
  select user_id, title, photo_url into v_seller_id, v_listing_title, v_listing_photo_url
  from public.listings
  where id = p_listing_id and status = 'active' and not is_paused and expires_at > now();
  if v_seller_id is null then raise exception 'Объявление недоступно'; end if;
  if v_seller_id = auth.uid() then raise exception 'Нельзя написать самому себе'; end if;
  if private.is_blocked_between(auth.uid(), v_seller_id) then
    raise exception 'Нельзя начать переписку: один из пользователей заблокировал другого';
  end if;
  insert into public.conversations(listing_id, buyer_id, seller_id, listing_title, listing_photo_url)
  values (p_listing_id, auth.uid(), v_seller_id, v_listing_title, v_listing_photo_url)
  on conflict (listing_id, buyer_id) do update set updated_at = now()
  returning id into v_conversation_id;
  return v_conversation_id;
end;
$function$;

grant usage on schema private to anon;
grant execute on function private.is_blocked_between(uuid, uuid) to anon;
