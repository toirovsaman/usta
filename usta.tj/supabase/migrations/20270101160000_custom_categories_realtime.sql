-- Publish shared custom categories to realtime clients so new categories
-- appear immediately for everyone who already has the marketplace open.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='custom_categories'
  ) then
    alter publication supabase_realtime add table public.custom_categories;
  end if;
end
$$;
