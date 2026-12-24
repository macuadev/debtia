-- Ganancias extra de un mes, separadas del salario fijo.
-- Ejecutar en proyectos que ya tienen el schema base.

create table if not exists public.month_earnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month_id uuid not null references public.months (id) on delete cascade,
  name text not null,
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists month_earnings_month_id_idx on public.month_earnings (month_id);
create index if not exists month_earnings_user_id_idx on public.month_earnings (user_id);

alter table public.month_earnings enable row level security;

drop policy if exists "month_earnings_own" on public.month_earnings;
create policy "month_earnings_own" on public.month_earnings
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.month_earnings to authenticated, service_role;
