-- Permite el tipo de deuda "savings" (ahorro con meta total).
-- Ejecutar en proyectos que ya tienen el schema base.

alter table public.debts drop constraint if exists debts_kind_check;
alter table public.debts
  add constraint debts_kind_check
  check (kind in ('card', 'subscription', 'loan', 'other', 'savings'));

alter table public.month_items drop constraint if exists month_items_kind_check;
alter table public.month_items
  add constraint month_items_kind_check
  check (kind in ('card', 'subscription', 'loan', 'other', 'savings'));
