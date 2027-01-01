create table if not exists public.custom_categories (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('materials','goods','services')),
  name text not null check (char_length(btrim(name)) between 2 and 40),
  normalized_name text not null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint custom_categories_section_normalized_unique unique (section, normalized_name)
);
create index if not exists custom_categories_section_name_idx on public.custom_categories(section, name);
alter table public.custom_categories enable row level security;
drop policy if exists custom_categories_public_read on public.custom_categories;
create policy custom_categories_public_read on public.custom_categories for select to anon, authenticated using (true);
drop policy if exists custom_categories_authenticated_insert on public.custom_categories;
create policy custom_categories_authenticated_insert on public.custom_categories for insert to authenticated
with check (auth.uid() = created_by and char_length(btrim(name)) between 2 and 40);
grant select on public.custom_categories to anon, authenticated;
grant insert on public.custom_categories to authenticated;
