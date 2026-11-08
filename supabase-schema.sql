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

create table if not exists public.app_state_history (
  id bigint generated always as identity primary key,
  app_state_id text not null,
  user_id uuid references auth.users(id) on delete cascade,
  state jsonb not null,
  state_updated_at timestamptz not null,
  backed_up_at timestamptz not null default now()
);

create index if not exists app_state_history_user_backed_up_at_idx
  on public.app_state_history(user_id, backed_up_at desc, id desc);
create index if not exists app_state_history_source_version_idx
  on public.app_state_history(app_state_id, state_updated_at);

alter table public.app_state_history enable row level security;

drop policy if exists "Users can read their own app state history"
  on public.app_state_history;
create policy "Users can read their own app state history"
  on public.app_state_history for select
  to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.app_state_history to authenticated;

insert into public.app_state_history (
  app_state_id,
  user_id,
  state,
  state_updated_at
)
select current_state.id, current_state.user_id, current_state.state, current_state.updated_at
from public.app_state as current_state
where current_state.user_id is not null
  and not exists (
    select 1
    from public.app_state_history as history
    where history.app_state_id = current_state.id
      and history.state_updated_at = current_state.updated_at
      and history.state = current_state.state
  );

create or replace function public.backup_app_state_before_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.state is not distinct from new.state then
    return new;
  end if;

  if not exists (
    select 1
    from public.app_state_history as history
    where history.app_state_id = old.id
      and history.state_updated_at = old.updated_at
      and history.state = old.state
  ) then
    insert into public.app_state_history (
      app_state_id,
      user_id,
      state,
      state_updated_at,
      backed_up_at
    )
    values (
      old.id,
      old.user_id,
      old.state,
      old.updated_at,
      pg_catalog.clock_timestamp()
    );
  end if;

  return new;
end;
$$;

drop trigger if exists app_state_backup_before_change on public.app_state;
create trigger app_state_backup_before_change
  before update of state on public.app_state
  for each row execute function public.backup_app_state_before_change();
