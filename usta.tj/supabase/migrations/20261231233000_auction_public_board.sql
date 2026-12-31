-- Publish only safe auction bid fields to the public board.
-- Private payment and account identifiers remain in auction_bids.
create table if not exists public.auction_public_bids (
  bid_id uuid primary key references public.auction_bids(id) on delete cascade,
  event_id uuid not null references public.auction_events(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  position integer not null check (position between 1 and 100),
  amount_minor bigint not null check (amount_minor > 0),
  status text not null check (status in ('paid','won')),
  created_at timestamptz not null
);

alter table public.auction_public_bids enable row level security;
revoke all on table public.auction_public_bids from public, anon, authenticated;
grant select on table public.auction_public_bids to anon, authenticated;

drop policy if exists "auction_public_bids_visible_read" on public.auction_public_bids;
create policy "auction_public_bids_visible_read"
on public.auction_public_bids
for select
to anon, authenticated
using (
  status in ('paid','won')
  and exists (
    select 1
    from public.auction_events e
    where e.id = event_id
      and e.status in ('active','settled')
  )
);

create index if not exists auction_public_bids_event_position_amount_idx
on public.auction_public_bids(event_id, position, amount_minor desc, created_at asc);

create schema if not exists private;

create or replace function private.sync_auction_public_bid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.auction_public_bids where bid_id = old.id;
    return old;
  end if;

  if new.status in ('paid','won') then
    insert into public.auction_public_bids(
      bid_id,event_id,listing_id,position,amount_minor,status,created_at
    )
    values(
      new.id,new.event_id,new.listing_id,new.position,new.amount_minor,new.status,new.created_at
    )
    on conflict (bid_id) do update
    set event_id=excluded.event_id,
        listing_id=excluded.listing_id,
        position=excluded.position,
        amount_minor=excluded.amount_minor,
        status=excluded.status,
        created_at=excluded.created_at;
  else
    delete from public.auction_public_bids where bid_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function private.sync_auction_public_bid() from public, anon, authenticated;

drop trigger if exists sync_auction_public_bid on public.auction_bids;
create trigger sync_auction_public_bid
after insert or update or delete on public.auction_bids
for each row execute function private.sync_auction_public_bid();

insert into public.auction_public_bids(
  bid_id,event_id,listing_id,position,amount_minor,status,created_at
)
select id,event_id,listing_id,position,amount_minor,status,created_at
from public.auction_bids
where status in ('paid','won')
on conflict (bid_id) do update
set event_id=excluded.event_id,
    listing_id=excluded.listing_id,
    position=excluded.position,
    amount_minor=excluded.amount_minor,
    status=excluded.status,
    created_at=excluded.created_at;
