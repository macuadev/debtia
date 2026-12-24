-- Deudas que el usuario sacó de un mes: no se vuelven a proyectar en ese mes.
create table if not exists public.month_debt_skips (
  user_id uuid not null references auth.users (id) on delete cascade,
  month_id uuid not null references public.months (id) on delete cascade,
  debt_key text not null,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (month_id, debt_key)
);

create index if not exists month_debt_skips_user_id_idx on public.month_debt_skips (user_id);

alter table public.month_debt_skips enable row level security;

drop policy if exists "month_debt_skips_own" on public.month_debt_skips;
create policy "month_debt_skips_own" on public.month_debt_skips
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.month_debt_skips to authenticated, service_role;
