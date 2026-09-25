create table if not exists public.app_state (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_state add column if not exists user_id uuid references auth.users(id) on delete cascade;
create unique index if not exists app_state_user_id_key
  on public.app_state(user_id)
  where user_id is not null;

alter table public.app_state enable row level security;

drop policy if exists "Allow public app state reads" on public.app_state;
drop policy if exists "Allow public app state writes" on public.app_state;
drop policy if exists "Users can read their own app state" on public.app_state;
create policy "Users can read their own app state"
  on public.app_state for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own app state" on public.app_state;
create policy "Users can insert their own app state"
  on public.app_state for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own app state" on public.app_state;
create policy "Users can update their own app state"
  on public.app_state for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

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
