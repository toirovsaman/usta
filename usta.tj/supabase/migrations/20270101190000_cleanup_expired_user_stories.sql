-- Remove expired story records automatically every 15 minutes.
create extension if not exists pg_cron with schema pg_catalog;
-- Stories stop being visible at expires_at; this job also removes their database rows.
create or replace function public.cleanup_expired_user_stories()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  deleted_count bigint;
begin
  delete from public.user_stories where expires_at <= now();
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.cleanup_expired_user_stories() from public, anon, authenticated;

select cron.unschedule(jobid)
from cron.job
where jobname = 'usta-expire-stories-every-15-minutes';

select cron.schedule(
  'usta-expire-stories-every-15-minutes',
  '*/15 * * * *',
  'select public.cleanup_expired_user_stories();'
);
