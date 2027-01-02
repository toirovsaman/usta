-- USTA system notifications extension. Existing social notifications remain compatible.
alter table public.user_notifications
  add column if not exists title text,
  add column if not exists body text,
  add column if not exists target_url text;

create index if not exists user_notifications_recipient_unread_created_idx
  on public.user_notifications (recipient_id, is_read, created_at desc);

create or replace function public.admin_broadcast_notification(p_title text, p_body text, p_target_url text default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Доступ запрещён';
  end if;
  if length(trim(coalesce(p_title,''))) < 2 or length(trim(coalesce(p_title,''))) > 140 then
    raise exception 'Некорректный заголовок уведомления';
  end if;
  if length(trim(coalesce(p_body,''))) < 1 or length(trim(coalesce(p_body,''))) > 2000 then
    raise exception 'Некорректный текст уведомления';
  end if;
  insert into public.user_notifications (recipient_id, actor_id, type, entity_id, is_read, title, body, target_url)
  select id, auth.uid(), 'system', null, false, trim(p_title), trim(p_body), nullif(trim(p_target_url),'')
  from public.profiles
  where id <> auth.uid();
  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

revoke all on function public.admin_broadcast_notification(text,text,text) from public;
grant execute on function public.admin_broadcast_notification(text,text,text) to authenticated;
