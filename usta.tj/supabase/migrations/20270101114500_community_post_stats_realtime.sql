do $$
begin
  begin alter publication supabase_realtime add table public.community_post_stats;
  exception when duplicate_object then null; end;
end;
$$;
