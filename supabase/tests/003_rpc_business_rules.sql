-- =============================================================================
-- Nadhif · Phase 2 · pgTAP 003 · RPC business rules
-- Dedupe, recurrence, validation, rate limits, confirmations, claims, flags,
-- moderation, queries and points.
--
-- Note: every statement shares one transaction timestamp, so the tests capture
-- explicit ids with \gset instead of ordering by now()-based columns.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select no_plan();

-- Isolate from any locally seeded demo data (rolled back at the end).
delete from public.sites;
delete from public.site_confirmations;
delete from public.report_flags;
delete from public.points_ledger;

-- Fixtures ------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'a@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"User A"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'b@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"User B"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'c@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"User C"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'd@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"User D"}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '99999999-9999-4999-8999-999999999999', 'authenticated', 'authenticated', 'mod@test.local', crypt('secret123', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"display_name":"Moderator"}', now(), now());

update public.profiles set role = 'moderator' where id = '99999999-9999-4999-8999-999999999999';

insert into storage.objects (bucket_id, name)
values
  ('report-photos', '11111111-1111-4111-8111-111111111111/p1.webp'),
  ('report-photos', '11111111-1111-4111-8111-111111111111/p2.webp'),
  ('report-photos', '11111111-1111-4111-8111-111111111111/p3.webp'),
  ('report-photos', '11111111-1111-4111-8111-111111111111/p4.webp'),
  ('report-photos', '11111111-1111-4111-8111-111111111111/p5.webp'),
  ('report-photos', '22222222-2222-4222-8222-222222222222/b1.webp'),
  ('cleanup-photos', '22222222-2222-4222-8222-222222222222/after.webp');

-- 1. Submit + dedupe ----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$ select public.submit_report(36.7538, 3.0588, 15, '11111111-1111-4111-8111-111111111111/p1.webp', 800, 600,
       '[{"class":"construction","confidence":0.9,"bbox":[0.1,0.1,0.3,0.3]}]'::jsonb) $$,
  'user A submits a valid report');
reset role;

select id as site_a from public.sites limit 1 \gset

select is((select count(*)::int from public.sites), 1, 'the first report creates one site');
select is((select report_count from public.sites), 1, 'site report_count is 1');
select ok((select severity_score > 0 from public.sites), 'server computed a severity score');
select ok((select priority_score > 0 from public.sites), 'server computed a priority score');
select ok((select severity_formula_version from public.reports limit 1) = 'severity-v1.1', 'formula version is recorded');
select ok((select (priority_breakdown -> 'components' -> 'severity') is not null from public.sites), 'priority breakdown is explainable');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$ select public.submit_report(36.7540, 3.0588, 15, '11111111-1111-4111-8111-111111111111/p2.webp', 800, 600,
       '[{"class":"plastic","confidence":0.8,"bbox":[0.2,0.2,0.2,0.2]}]'::jsonb) $$,
  'user A submits a second report ~22m away');
reset role;

select is((select count(*)::int from public.sites), 1, 'a report within 30m attaches to the same site (dedupe)');
select is((select report_count from public.sites), 2, 'site report_count is recomputed to 2');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$ select public.submit_report(36.7560, 3.0588, 15, '11111111-1111-4111-8111-111111111111/p3.webp', 800, 600,
       '[{"class":"household","confidence":0.7,"bbox":[0.3,0.3,0.2,0.2]}]'::jsonb) $$,
  'user A submits a report ~245m away');
reset role;

select id as site_b from public.sites where id <> :'site_a' \gset

select is((select count(*)::int from public.sites), 2, 'a report outside the radius creates a new site');

-- 2. Validation --------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select throws_like(
  $$ select public.submit_report(100, 3.05, 15, '11111111-1111-4111-8111-111111111111/p4.webp', 800, 600,
       '[{"class":"plastic","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'LOCATION_INVALID%', 'rejects out-of-range coordinates');

select throws_like(
  $$ select public.submit_report(36.75, 3.05, 900, '11111111-1111-4111-8111-111111111111/p4.webp', 800, 600,
       '[{"class":"plastic","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'ACCURACY_INVALID%', 'rejects accuracy above the limit');

select throws_like(
  $$ select public.submit_report(36.75, 3.05, 15, '11111111-1111-4111-8111-111111111111/p4.webp', 800, 600,
       '[{"class":"not_a_class","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'DETECTIONS_INVALID%', 'rejects unknown waste classes');

select throws_like(
  $$ select public.submit_report(36.75, 3.05, 15, '11111111-1111-4111-8111-111111111111/p4.webp', 800, 600,
       (select jsonb_agg(jsonb_build_object('class','plastic','confidence',0.5,'bbox',jsonb_build_array(0.1,0.1,0.1,0.1))) from generate_series(1,101))) $$,
  'DETECTIONS_INVALID%', 'rejects more than 100 detections');

select throws_like(
  $$ select public.submit_report(36.75, 3.05, 15, '22222222-2222-4222-8222-222222222222/b1.webp', 800, 600,
       '[{"class":"plastic","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'PHOTO_NOT_OWNED%', 'rejects a photo path from another user');

select throws_like(
  $$ select public.submit_report(36.75, 3.05, 15, '11111111-1111-4111-8111-111111111111/missing.webp', 800, 600,
       '[{"class":"plastic","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'PHOTO_NOT_FOUND%', 'rejects a photo that was never uploaded');

-- 3. Anonymous (no user) cannot execute mutations ----------------------------
reset role;
set local role anon;
select throws_ok(
  $$ select public.submit_report(36.75, 3.05, 15, 'x/y.webp', 1, 1, '[]'::jsonb) $$,
  '42501', null, 'anon role cannot execute submit_report');
reset role;

-- 4. Rate limits -------------------------------------------------------------
update public.app_config set value = '3'::jsonb where key = 'report_rate_hourly';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select throws_like(
  $$ select public.submit_report(36.76, 3.05, 15, '11111111-1111-4111-8111-111111111111/p4.webp', 800, 600,
       '[{"class":"plastic","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'RATE_LIMITED%', 'hourly rate limit is enforced from app_config');
reset role;

update public.app_config set value = '10'::jsonb where key = 'report_rate_hourly';

-- 5. Recurrence --------------------------------------------------------------
update public.sites set status = 'cleaned', cleaned_at = now() where id = :'site_a';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$ select public.submit_report(36.7538, 3.0588, 15, '11111111-1111-4111-8111-111111111111/p4.webp', 800, 600,
       '[{"class":"plastic","confidence":0.9,"bbox":[0.1,0.1,0.2,0.2]}]'::jsonb) $$,
  'a report on a recently cleaned site is accepted');
reset role;

select is((select recurrence_count from public.sites where id = :'site_a'), 1, 'the cleaned site was reopened as a recurrence');
select is((select status::text from public.sites where id = :'site_a'), 'reported', 'reopened site is reported again');
select is((select cleaned_at from public.sites where id = :'site_a'), null, 'cleaned_at is cleared on recurrence');

-- 6. Confirmations -----------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select throws_like(
  $$ select public.confirm_site('11111111-1111-4111-8111-111111111111'::uuid) $$,
  'SITE_NOT_FOUND%', 'unknown site ids are rejected');
select throws_like(
  format($$ select public.confirm_site(%L) $$, :'site_a'),
  'CANNOT_CONFIRM_OWN_REPORT%', 'a reporter cannot confirm their own site');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is(
  (select public.confirm_site(:'site_a'::uuid) ->> 'confirmed'),
  'true', 'another user can confirm a site');
select is(
  (select public.confirm_site(:'site_a'::uuid) ->> 'confirmed'),
  'false', 'confirming twice is idempotent');
reset role;

-- 7. Claims ------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select lives_ok(
  format($$ select public.claim_site(%L) $$, :'site_a'),
  'user B claims the first site');
select throws_like(
  format($$ select public.claim_site(%L) $$, :'site_a'),
  'ALREADY_CLAIMED%', 'user B cannot claim the same site twice');
select lives_ok(
  format($$ select public.claim_site(%L) $$, :'site_b'),
  'user B claims a second site');
select throws_ok(
  $$ insert into public.cleanups (site_id, volunteer_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'users cannot insert cleanups directly');
reset role;

-- Third active claim must be rejected: create a third site and try.
insert into public.sites (location) values ('SRID=4326;POINT(3.2 36.7)'::geography) returning id as site_c \gset

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select throws_like(
  format($$ select public.claim_site(%L) $$, :'site_c'),
  'CLAIM_LIMIT%', 'max 2 active claims per user');

-- 8. Cleanup submission ------------------------------------------------------
select lives_ok(
  format($$ select public.submit_cleanup(
       %L,
       '22222222-2222-4222-8222-222222222222/after.webp',
       '[{"class":"plastic","confidence":0.4,"bbox":[0.1,0.1,0.1,0.1]}]'::jsonb) $$,
    (select id from public.cleanups where volunteer_id = '22222222-2222-4222-8222-222222222222' and site_id = :'site_a'::uuid)),
  'user B submits an after photo for their claim');
reset role;

select is((select count(*)::int from public.cleanups where status = 'submitted'), 1, 'cleanup moved to submitted');
select is((select status::text from public.sites where id = :'site_a'), 'claimed', 'site stays claimed until Phase 5 verification');

-- 9. Flags -------------------------------------------------------------------
select id as flag_target from public.reports where user_id = '11111111-1111-4111-8111-111111111111' order by photo_path limit 1 \gset

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select throws_like(
  format($$ select public.flag_report(%L) $$, :'flag_target'),
  'CANNOT_FLAG_OWN_REPORT%', 'a reporter cannot flag their own report');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is(
  (select public.flag_report(:'flag_target'::uuid) ->> 'flag_count'),
  '1', 'first flag increments the count');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select is(
  (select public.flag_report(:'flag_target'::uuid) ->> 'flag_count'),
  '2', 'second flag increments the count');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
select is(
  (select public.flag_report(:'flag_target'::uuid) ->> 'hidden'),
  'true', 'third flag auto-hides the report');
reset role;

select is((select hidden from public.reports where id = :'flag_target'), true, 'hidden flag persisted');

-- 10. Moderation -------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);
select lives_ok(
  format($$ select public.moderator_set_site_hidden(%L, true) $$, :'site_b'),
  'moderator can hide a site');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select throws_like(
  format($$ select public.moderator_set_site_hidden(%L, false) $$, :'site_b'),
  'FORBIDDEN%', 'citizen cannot use moderator tools');
reset role;

-- 11. Query RPCs -------------------------------------------------------------
select is(
  (select count(*)::int from public.sites_in_bbox(2.7, 36.55, 3.45, 36.95)),
  (select count(*)::int from public.sites where not hidden),
  'bbox query excludes hidden sites');
select is((select public.health() ->> 'ok'), 'true', 'health returns ok');
select is(public.site_detail(:'site_b'::uuid), null, 'site_detail returns null for hidden sites');
select ok(public.site_detail(:'site_a'::uuid) ? 'reports', 'site_detail returns reports key');
select is(
  jsonb_array_length(public.site_detail(:'site_a'::uuid) -> 'reports'),
  (select count(*)::int from public.reports r join public.sites s on s.id = r.site_id where r.site_id = :'site_a' and not r.hidden),
  'site_detail hides flagged reports');

-- 12. Impact -----------------------------------------------------------------
select ok((public.impact_stats(false) ->> 'total_reports')::int > 0, 'impact counts real reports');
select ok((public.impact_stats(false) ->> 'median_hours_to_clean') is null, 'median is null when nothing was cleaned');
select ok((public.impact_stats(true) ->> 'include_demo')::boolean, 'impact accepts include_demo');

-- 13. Points -----------------------------------------------------------------
select ok((select points > 0 from public.profiles where id = '11111111-1111-4111-8111-111111111111'), 'reporter earned points');
select ok((select count(*) > 0 from public.points_ledger where user_id = '11111111-1111-4111-8111-111111111111'), 'points ledger has entries');

select * from finish();
rollback;
