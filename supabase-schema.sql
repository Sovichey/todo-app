create table if not exists public.app_state (
  id text primary key,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_state enable row level security;

drop policy if exists "Allow public app state reads" on public.app_state;
create policy "Allow public app state reads"
  on public.app_state for select
  using (true);

drop policy if exists "Allow public app state writes" on public.app_state;
create policy "Allow public app state writes"
  on public.app_state for all
  using (true)
  with check (true);

do $$
begin
  if not exists (
    select 1
    from pg_publication_rel
    join pg_class on pg_class.oid = pg_publication_rel.prrelid
    join pg_namespace on pg_namespace.oid = pg_class.relnamespace
    join pg_publication on pg_publication.oid = pg_publication_rel.prpubid
    where pg_publication.pubname = 'supabase_realtime'
      and pg_namespace.nspname = 'public'
      and pg_class.relname = 'app_state'
  ) then
    alter publication supabase_realtime add table public.app_state;
  end if;
end
$$;
