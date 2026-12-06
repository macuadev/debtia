-- =============================================================================
-- Debtia — Grants para Data API (service_role / authenticated / anon)
-- Necesario en proyectos nuevos donde las tablas no se exponen automáticamente.
-- =============================================================================

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select on tables to anon;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to authenticated, service_role;
