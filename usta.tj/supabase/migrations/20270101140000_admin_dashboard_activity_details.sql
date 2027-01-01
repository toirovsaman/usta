create or replace function public.get_usta_admin_dashboard()
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_user uuid := auth.uid(); v_role text; v_result jsonb;
begin
  if v_user is null then raise exception 'Требуется авторизация'; end if;
  select role into v_role from public.profiles where id=v_user;
  if coalesce(v_role,'') <> 'admin' then raise exception 'Недостаточно прав'; end if;
  select jsonb_build_object(
    'generated_at',now(),
    'visits_total',(select count(*) from public.page_view_events),
    'visits_24h',(select count(*) from public.page_view_events where created_at>=now()-interval '24 hours'),
    'visitors_24h',(select count(distinct visitor_key) from public.page_view_events where created_at>=now()-interval '24 hours'),
    'visits_7d',(select count(*) from public.page_view_events where created_at>=now()-interval '7 days'),
    'visitors_7d',(select count(distinct visitor_key) from public.page_view_events where created_at>=now()-interval '7 days'),
    'visits_by_day',(select coalesce(jsonb_agg(jsonb_build_object('date',g.day_start::date,'views',coalesce(v.views,0)) order by g.day_start),'[]'::jsonb)
      from generate_series(date_trunc('day',now()) - interval '6 days',date_trunc('day',now()),interval '1 day') as g(day_start)
      left join (select date_trunc('day',created_at)::date as visit_date,count(*) as views from public.page_view_events where created_at>=current_date-6 group by 1) v on v.visit_date=g.day_start::date),
    'top_routes',(select coalesce(jsonb_agg(jsonb_build_object('route',route,'views',views) order by views desc),'[]'::jsonb)
      from (select route,count(*) views from public.page_view_events where created_at>=now()-interval '7 days' group by route order by count(*) desc limit 8) q),
    'recent_activity',(select coalesce(jsonb_agg(jsonb_build_object('route',route,'created_at',created_at) order by created_at desc),'[]'::jsonb)
      from (select route,created_at from public.page_view_events order by created_at desc limit 12) a),
    'users_total',(select count(*) from public.profiles),
    'users_7d',(select count(*) from public.profiles where created_at>=now()-interval '7 days'),
    'users_24h',(select count(*) from public.profiles where created_at>=now()-interval '24 hours'),
    'listings_total',(select count(*) from public.listings),
    'listings_active',(select count(*) from public.listings where status='active' and not coalesce(is_paused,false) and (expires_at is null or expires_at>now())),
    'listings_pending',(select count(*) from public.listings where status='pending_payment'),
    'listing_views_total',(select count(*) from public.listing_views),
    'messages_total',(select count(*) from public.conversation_messages),
    'communities_total',(select count(*) from public.communities),
    'community_members_total',(select count(*) from public.community_members),
    'community_posts_total',(select count(*) from public.community_posts),
    'stories_active',(select count(*) from public.user_stories where expires_at>now()),
    'subscriptions_active',(select count(*) from public.profiles where role='admin' or subscription_expires_at>now())
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.get_usta_admin_dashboard() from public,anon,authenticated;
grant execute on function public.get_usta_admin_dashboard() to authenticated;