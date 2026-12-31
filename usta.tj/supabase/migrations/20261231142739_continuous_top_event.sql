-- Keep USTA promotion continuously available. Ranking itself is unlimited and sorted by paid bid amount.
do $$
begin
  if not exists (
    select 1 from public.auction_events where status='active'
  ) then
    insert into public.auction_events(title,starts_at,ends_at,status,max_positions)
    values('Продвижение USTA',now(),'infinity'::timestamptz,'active',100);
  end if;
end;
$$;