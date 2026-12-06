-- Custom icons for debts / month items
alter table public.month_items
  add column if not exists icon_url text;

alter table public.debts
  add column if not exists icon_url text;

-- Public bucket for uploaded icons
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'debt-icons',
  'debt-icons',
  true,
  1048576,
  array[
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/svg+xml',
    'image/gif',
    'image/x-icon',
    'image/vnd.microsoft.icon',
    'image/bmp'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "debt_icons_public_read" on storage.objects;
create policy "debt_icons_public_read"
  on storage.objects for select
  to public
  using (bucket_id = 'debt-icons');

drop policy if exists "debt_icons_own_insert" on storage.objects;
create policy "debt_icons_own_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'debt-icons'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "debt_icons_own_update" on storage.objects;
create policy "debt_icons_own_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'debt-icons'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'debt-icons'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "debt_icons_own_delete" on storage.objects;
create policy "debt_icons_own_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'debt-icons'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
