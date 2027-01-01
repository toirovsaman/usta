create or replace function public.get_community_post_stats(p_post_ids uuid[])
returns table(post_id uuid,reaction_count bigint,comment_count bigint,reacted boolean)
language sql stable security definer set search_path=public,pg_temp
as $$
  select p.id,
    count(distinct r.user_id)::bigint,
    count(distinct cm.id)::bigint,
    coalesce(bool_or(r.user_id=auth.uid()),false)
  from public.community_posts p
  join public.communities c on c.id=p.community_id
  left join public.community_post_reactions r on r.post_id=p.id
  left join public.community_post_comments cm on cm.post_id=p.id
  where p.id=any(coalesce(p_post_ids,'{}'::uuid[]))
    and (c.visibility='public' or c.owner_id=auth.uid()
      or exists(select 1 from public.community_members m where m.community_id=c.id and m.user_id=auth.uid()))
  group by p.id;
$$;
revoke all on function public.get_community_post_stats(uuid[]) from public;
grant execute on function public.get_community_post_stats(uuid[]) to anon,authenticated;
