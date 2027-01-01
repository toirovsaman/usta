-- Public-safe aggregate counters avoid exposing individual reactions or using a public SECURITY DEFINER RPC.
create table public.community_post_stats (
  post_id uuid primary key references public.community_posts(id) on delete cascade,
  reaction_count bigint not null default 0 check (reaction_count>=0),
  comment_count bigint not null default 0 check (comment_count>=0)
);
alter table public.community_post_stats enable row level security;
revoke all on public.community_post_stats from public,anon,authenticated;
grant select on public.community_post_stats to anon,authenticated;
create policy "Visible community post counters"
on public.community_post_stats for select to anon,authenticated
using(exists(
  select 1 from public.community_posts p join public.communities c on c.id=p.community_id
  where p.id=community_post_stats.post_id
    and (c.visibility='public' or c.owner_id=(select auth.uid())
      or exists(select 1 from public.community_members m where m.community_id=c.id and m.user_id=(select auth.uid())))
));

create or replace function private.sync_community_post_stats()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_post_id uuid;
begin
  if tg_table_name='community_posts' then
    if tg_op='INSERT' then
      insert into public.community_post_stats(post_id) values(new.id) on conflict(post_id) do nothing;
      return new;
    end if;
  elsif tg_table_name='community_post_reactions' then
    v_post_id:=case when tg_op='DELETE' then old.post_id else new.post_id end;
    insert into public.community_post_stats(post_id) values(v_post_id) on conflict(post_id) do nothing;
    update public.community_post_stats
      set reaction_count=greatest(0,reaction_count+case when tg_op='INSERT' then 1 else -1 end)
      where post_id=v_post_id;
    if tg_op='DELETE' then return old; else return new; end if;
  elsif tg_table_name='community_post_comments' then
    v_post_id:=case when tg_op='DELETE' then old.post_id else new.post_id end;
    insert into public.community_post_stats(post_id) values(v_post_id) on conflict(post_id) do nothing;
    update public.community_post_stats
      set comment_count=greatest(0,comment_count+case when tg_op='INSERT' then 1 else -1 end)
      where post_id=v_post_id;
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  return null;
end;
$$;
revoke all on function private.sync_community_post_stats() from public,anon,authenticated;
drop trigger if exists community_post_stats_init on public.community_posts;
create trigger community_post_stats_init after insert on public.community_posts
for each row execute function private.sync_community_post_stats();
drop trigger if exists community_post_stats_reactions on public.community_post_reactions;
create trigger community_post_stats_reactions after insert or delete on public.community_post_reactions
for each row execute function private.sync_community_post_stats();
drop trigger if exists community_post_stats_comments on public.community_post_comments;
create trigger community_post_stats_comments after insert or delete on public.community_post_comments
for each row execute function private.sync_community_post_stats();

insert into public.community_post_stats(post_id,reaction_count,comment_count)
select p.id,
  (select count(*) from public.community_post_reactions r where r.post_id=p.id),
  (select count(*) from public.community_post_comments c where c.post_id=p.id)
from public.community_posts p
on conflict(post_id) do update set
  reaction_count=excluded.reaction_count,comment_count=excluded.comment_count;

drop function if exists public.get_community_post_stats(uuid[]);
drop function if exists public.get_community_post_reaction_count(uuid);
