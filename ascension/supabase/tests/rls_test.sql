\set ON_ERROR_STOP 0
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
insert into auth.users values (:A, 'a@x'), (:B, 'b@x');
select 'profiles auto-created: ' || count(*) from profiles;

-- act as A
set role authenticated; select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
insert into profiles (id, dob, display_name) values (:A, '1995-04-02', 'A') on conflict (id) do update set dob = excluded.dob, display_name = excluded.display_name;
insert into plans values ('11111111-1111-1111-1111-111111111111', :A, now(), 90, '1.0.0', 'active') on conflict (id) do update set status = excluded.status;
insert into plan_phases (plan_id, user_id, sort_order, title, start_day, end_day) values ('11111111-1111-1111-1111-111111111111', :A, 0, 'Foundation', 0, 21) on conflict (plan_id, sort_order) do update set title = excluded.title;
insert into plan_modules (plan_id, user_id, module_slug, phase_order, recommended_reason) values ('11111111-1111-1111-1111-111111111111', :A, 'x', 0, 'because') on conflict (plan_id, module_slug) do nothing;
insert into daily_tasks (user_id, plan_id, task_template_key, date, status) values (:A, '11111111-1111-1111-1111-111111111111', 'k', '2026-12-03', 'done') on conflict (user_id, date, task_template_key) do update set status = excluded.status;
insert into progress_photos values ('22222222-2222-2222-2222-222222222222', :A, 'aaaaaaaa-0000-0000-0000-000000000001/p.jpg', 'front', '2026-12-03', 0, null);
insert into progress_photos values ('33333333-3333-3333-3333-333333333333', :A, 'local://33333333-3333-3333-3333-333333333333', 'front', '2026-12-03', null, null);
insert into storage.objects (bucket_id, name) values ('progress-photos', 'aaaaaaaa-0000-0000-0000-000000000001/p.jpg');
\echo '--- expected failures (A) ---'
update profiles set dob = '2015-01-01' where id = :A;
insert into progress_photos values ('44444444-4444-4444-4444-444444444444', :A, 'bbbbbbbb-0000-0000-0000-000000000002/steal.jpg', 'front', '2026-12-03', null, null);
insert into storage.objects (bucket_id, name) values ('progress-photos', 'bbbbbbbb-0000-0000-0000-000000000002/x.jpg');
insert into modules (slug,title,category,phase,difficulty,minutes,summary,body,version) values ('evil','e','body','build','x',1,'s','{}','1');
insert into daily_tasks (user_id, task_template_key, date, status) values (:B, 'k', '2026-12-03', 'done');
insert into profiles (id, photo_mode) values (:A, 'cloud') on conflict (id) do update set photo_mode = excluded.photo_mode;

-- act as B
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', false);
\echo '--- B sees of A (all should be 0) ---'
select 'profiles ' || count(*) from profiles where id = :A
union all select 'plans ' || count(*) from plans
union all select 'tasks ' || count(*) from daily_tasks
union all select 'photos ' || count(*) from progress_photos
union all select 'objects ' || count(*) from storage.objects
union all select 'modules readable ' || count(*) from modules;
\echo '--- B attaches a phase to A plan (should fail) ---'
insert into plan_phases (plan_id, user_id, sort_order, title, start_day, end_day) values ('11111111-1111-1111-1111-111111111111', :B, 1, 'x', 0, 1);
update daily_tasks set status = 'skipped';
select 'B update touched nothing; A task status = ' || (select status from daily_tasks limit 1) ;
reset role;
select 'A task still: ' || status from daily_tasks;

-- anon sees nothing personal
set role anon; select set_config('request.jwt.claim.sub', '', false);
select 'anon profiles ' || count(*) from profiles;
reset role;

\echo '--- cascade ---'
delete from auth.users where id = :A;
select 'rows left for A: ' || ((select count(*) from profiles where id = :A) + (select count(*) from plans) + (select count(*) from plan_phases) + (select count(*) from plan_modules) + (select count(*) from daily_tasks) + (select count(*) from progress_photos));
