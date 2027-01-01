-- Adds the sample events to Antigone, and the Cast department that some of them
-- belong to. Run it after seed.sql and event_functions.sql. It works on a
-- database that's already set up, and running it twice is safe: it skips any
-- event Antigone already has with the same title and start time.
--
-- Days are counted from strike, the date below: 0 is strike, and -4 is opening
-- night. To use another month, change it to that month's last Monday before you
-- run this, and change the one in seed_todos.sql to match. Times are US Eastern.

begin;

do $$
declare
  v_production bigint;
  v_cast bigint;
begin
  select id into strict v_production
  from production_manager.production where production_name = 'Antigone';

  if exists (
    select 1
    from production_manager.production_department pd
    join production_manager.department d on d.id = pd.department_id
    where pd.production_id = v_production and d.department_name = 'Cast'
  ) then
    return;
  end if;

  select min(id) into v_cast
  from production_manager.department where department_name = 'Cast';
  if v_cast is null then
    insert into production_manager.department (department_name) values ('Cast')
    returning id into v_cast;
  end if;
  insert into production_manager.production_department (production_id, department_id)
  values (v_production, v_cast);
end $$;

with strike as (
  select date '2027-01-25' as strike_date
),
-- No department means the full production.
sample (title, event_type, department, day, starts, ends, location, creator) as (values
  ('Auditions',            'Rehearsal',   'Cast',     -27, '18:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Callbacks',            'Rehearsal',   'Cast',     -26, '18:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Design presentation',  'Meeting',     null,       -24, '17:00', '18:30', 'Rehearsal Room', 'scarlet'),
  ('Scene shop cleanup',   'Crew call',   'Scenic',   -23, '10:00', '12:00', 'Scene Shop',     'mustard'),
  ('Production meeting',   'Meeting',     null,       -21, '17:00', '18:00', 'Rehearsal Room', 'scarlet'),
  ('Read-through',         'Rehearsal',   null,       -20, '18:00', '21:00', 'Rehearsal Room', 'scarlet'),
  ('Costume measurements', 'Crew call',   'Costumes', -19, '15:00', '17:00', 'Costume Shop',   'peacock'),
  ('Scene work rehearsal', 'Rehearsal',   'Cast',     -18, '18:00', '21:00', 'Rehearsal Room', 'scarlet'),
  ('Props pull',           'Crew call',   'Props',    -17, '14:00', '16:00', 'Scene Shop',     'scarlet'),
  ('Set build day',        'Crew call',   'Scenic',   -16, '10:00', '15:00', 'Scene Shop',     'mustard'),
  ('Production meeting',   'Meeting',     null,       -14, '17:00', '18:00', 'Rehearsal Room', 'scarlet'),
  ('Off-book rehearsal',   'Rehearsal',   'Cast',     -13, '18:00', '21:00', 'Rehearsal Room', 'scarlet'),
  ('Lighting hang',        'Crew call',   'Lighting', -12, '18:00', '21:00', 'Little Theatre', 'white'),
  ('Run-through',          'Rehearsal',   null,       -11, '18:00', '21:00', 'Rehearsal Room', 'scarlet'),
  ('Blocking rehearsal',   'Rehearsal',   'Cast',     -10, '18:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Scenic work call',     'Crew call',   'Scenic',   -9,  '10:00', '13:00', 'Little Theatre', 'mustard'),
  ('Costume fittings',     'Crew call',   'Costumes', -9,  '14:00', '16:00', 'Costume Shop',   'peacock'),
  ('Lighting focus',       'Crew call',   'Lighting', -8,  '12:00', '15:00', 'Little Theatre', 'white'),
  ('Production meeting',   'Meeting',     null,       -7,  '17:00', '18:00', 'Rehearsal Room', 'scarlet'),
  ('Tech rehearsal',       'Rehearsal',   null,       -6,  '18:00', '22:00', 'Little Theatre', 'scarlet'),
  ('Dress rehearsal',      'Rehearsal',   null,       -5,  '18:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Opening night',        'Performance', null,       -4,  '19:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Performance',          'Performance', null,       -3,  '19:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Performance',          'Performance', null,       -2,  '19:00', '21:00', 'Little Theatre', 'scarlet'),
  ('Closing performance',  'Performance', null,       -1,  '14:00', '16:00', 'Little Theatre', 'scarlet'),
  ('Strike',               'Crew call',   null,       0,   '18:00', '22:00', 'Little Theatre', 'scarlet')
),
sample_event as (
  select
    pr.id as production_id, m.user_id as creator_id,
    s.title, s.event_type, s.department, s.location,
    (strike.strike_date + s.day + s.starts::time) at time zone 'America/New_York' as start_time,
    (strike.strike_date + s.day + s.ends::time) at time zone 'America/New_York' as end_time
  from sample s
  cross join strike
  join production_manager.production pr on pr.production_name = 'Antigone'
  join production_manager."user" u on u.user_name = s.creator
  join production_manager.production_member m
    on m.user_id = u.id and m.production_id = pr.id
),
new_event as (
  insert into production_manager.event
    (production_id, creator_id, title, start_time, end_time, location, event_type)
  select production_id, creator_id, title, start_time, end_time, location, event_type
  from sample_event s
  where not exists (
    select 1 from production_manager.event e
    where e.production_id = s.production_id
      and e.title = s.title
      and e.start_time = s.start_time
  )
  order by start_time
  returning id, production_id, title, start_time
)
insert into production_manager.event_department (production_id, event_id, department_id)
select n.production_id, n.id, pd.department_id
from new_event n
join sample_event s on s.title = n.title and s.start_time = n.start_time
join production_manager.department d on d.department_name = s.department
join production_manager.production_department pd
  on pd.department_id = d.id and pd.production_id = n.production_id;

commit;

-- Lists Antigone's events. Expect 26 samples, plus any you made yourself.
select
  e.start_time at time zone 'America/New_York' as starts,
  e.end_time at time zone 'America/New_York' as ends,
  e.title, e.event_type, e.location, u.user_name as created_by,
  coalesce(string_agg(d.department_name, ', ' order by d.department_name), 'Full production')
    as departments
from production_manager.event e
join production_manager.production pr on pr.id = e.production_id
join production_manager."user" u on u.id = e.creator_id
left join production_manager.event_department ed on ed.event_id = e.id
left join production_manager.department d on d.id = ed.department_id
where pr.production_name = 'Antigone'
group by e.id, u.user_name
order by e.start_time, e.id;
