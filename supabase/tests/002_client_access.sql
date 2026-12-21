-- =============================================================================
-- Nadhif · Phase 2 · pgTAP 002 · Client access: grants, RLS and storage folders
-- Proves: clients cannot write tables directly, can only see visible content,
-- users cannot touch other users' rows or storage folders.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select no_plan();

-- Isolate from any locally seeded demo data. This runs inside the test
-- transaction and is rolled back, so the local database is untouched.
delete from public.sites;
delete from public.site_confirmations;
delete from public.report_flags;
delete from public.points_ledger;

-- Fixtures (as the database owner, which bypasses RLS) -----------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'a@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"User A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'b@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"User B"}', now(), now());

insert into public.sites (id, location, status)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'SRID=4326;POINT(3.0588 36.7538)'::geography, 'reported'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'SRID=4326;POINT(3.0600 36.7540)'::geography, 'reported');

update public.sites set hidden = true where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

insert into public.reports (id, site_id, user_id, photo_path, location, hidden)
values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111/visible.webp', 'SRID=4326;POINT(3.0588 36.7538)'::geography, false),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111/hidden.webp', 'SRID=4326;POINT(3.0588 36.7538)'::geography, true);

insert into public.points_ledger (user_id, delta, reason, ref)
values ('11111111-1111-4111-8111-111111111111', 5, 'report_submitted', 'report:test');

-- ANON: read-only, visible content only ---------------------------------------
set local role anon;
select is((select count(*)::int from public.sites), 1, 'anon sees only the visible site');
select is((select count(*)::int from public.reports), 1, 'anon sees only the visible report');
select throws_ok(
  $$ insert into public.sites (location) values ('SRID=4326;POINT(3 36)'::geography) $$,
  '42501', null, 'anon cannot insert sites directly');
select throws_ok(
  $$ update public.sites set severity_score = 100 $$,
  '42501', null, 'anon cannot update sites directly');
select throws_ok(
  $$ insert into public.reports (site_id, photo_path, location) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x/y.webp', 'SRID=4326;POINT(3 36)'::geography) $$,
  '42501', null, 'anon cannot insert reports directly');
select throws_ok(
  $$ insert into public.site_events (site_id, type) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'reported') $$,
  '42501', null, 'anon cannot insert events directly');
select throws_ok(
  $$ insert into public.points_ledger (user_id, delta, reason) values ('11111111-1111-4111-8111-111111111111', 999, 'report_submitted') $$,
  '42501', null, 'anon cannot write the points ledger');
select throws_ok(
  $$ select count(*) from public.points_ledger $$,
  '42501', null, 'anon cannot read anyone''s points ledger');
reset role;

-- USER A: own rows only ------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 1, 'user A sees only their own profile');
select is((select display_name from public.profiles), 'User A', 'user A sees their own display name');
select lives_ok(
  $$ update public.profiles set display_name = 'User A renamed' where id = '11111111-1111-4111-8111-111111111111' $$,
  'user A can update their own profile');
select is_empty(
  $$ update public.profiles set display_name = 'hacked' where id = '22222222-2222-4222-8222-222222222222' returning id $$,
  'user A cannot update user B profile');
select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '11111111-1111-4111-8111-111111111111' $$,
  '42501', null, 'user A cannot promote themselves (role column is not granted)');
select throws_ok(
  $$ insert into public.reports (site_id, photo_path, location) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111/x.webp', 'SRID=4326;POINT(3 36)'::geography) $$,
  '42501', null, 'authenticated users cannot insert reports directly');

-- Storage folder isolation
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('report-photos', '11111111-1111-4111-8111-111111111111/own.webp') $$,
  'user A can upload into their own folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('report-photos', '22222222-2222-4222-8222-222222222222/evil.webp') $$,
  '42501', null, 'user A cannot upload into user B folder');
reset role;

-- User B confirms they still see their own profile untouched.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is((select display_name from public.profiles), 'User B', 'user B profile was not modified');
reset role;

select * from finish();
rollback;
