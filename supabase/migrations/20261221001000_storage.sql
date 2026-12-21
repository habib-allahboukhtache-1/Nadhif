-- =============================================================================
-- Nadhif · Phase 2 · 010 · Storage buckets and object policies
-- Decision (docs/DECISIONS.md D016): public read buckets for demo simplicity,
-- with EXIF stripping on the client, a flag/hide flow and moderator tools.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('report-photos', 'report-photos', true, 1572864, array['image/webp', 'image/jpeg']),
  ('cleanup-photos', 'cleanup-photos', true, 1572864, array['image/webp', 'image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Anyone can view photos (public bucket).
drop policy if exists "nadhif public photo read" on storage.objects;
create policy "nadhif public photo read" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('report-photos', 'cleanup-photos'));

-- Authenticated users (including anonymous) may only upload into their own
-- folder: <bucket>/<auth.uid()>/<file>.
drop policy if exists "nadhif own photo upload" on storage.objects;
create policy "nadhif own photo upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Users may replace/delete only their own objects.
drop policy if exists "nadhif own photo update" on storage.objects;
create policy "nadhif own photo update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "nadhif own photo delete" on storage.objects;
create policy "nadhif own photo delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('report-photos', 'cleanup-photos')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
