-- Adds the sample to-dos to Antigone, taken from lib/state.js. Run it after
-- seed.sql and todo_functions.sql. It works on a database that's already set up,
-- and running it twice is safe: it skips any title Antigone already has.
--
-- Due dates are counted from strike, the last Monday of the month you run this
-- in: 0 is strike, and -4 is the Thursday before. They don't move after that.

with sample (title, assignee, due_day, priority, creator) as (values
  ('Post cast list',              'scarlet', -25, 'High',   'scarlet'),
  ('Order lumber',                'mustard', -23, 'Medium', 'green'),
  ('Post rehearsal schedule',     'scarlet', -20, 'High',   'scarlet'),
  ('Submit set drawings',         'mustard', -18, 'High',   'green'),
  ('Send measurement sheet',      'plum',    -17, 'Medium', 'peacock'),
  ('Finish light plot draft',     'white',   -13, 'High',   'white'),
  ('Approve scenic budget',        'green',   -11, 'Medium', 'mustard'),
  ('Finalize costume renderings', 'peacock', -10, 'High',   'peacock'),
  ('Confirm co-op pickup',        'green',    -9, 'High',   'mustard'),
  ('Review lighting plot',        'scarlet',  -8, 'Medium', 'white'),
  ('Send rehearsal report',       'scarlet',  -7, 'Medium', 'scarlet'),
  ('Plan strike assignments',     'mustard',  -3, 'Medium', 'scarlet'),
  ('Return borrowed costumes',    'plum',      0, 'High',   'peacock')
),
-- The role each person's to-dos are for, in case they hold several.
sample_role (user_name, role_title) as (values
  ('scarlet', 'Stage Manager'),
  ('green',   'Producer'),
  ('peacock', 'Costume Designer'),
  ('plum',    'Costume Coordinator'),
  ('white',   'Lighting Designer'),
  ('mustard', 'Scenic Coordinator')
),
-- Everyone above who is in Antigone. The role is blank if they don't hold it.
person as (
  select m.production_id, m.user_id, u.user_name, held.role_id
  from production_manager.production_member m
  join production_manager.production pr
    on pr.id = m.production_id and pr.production_name = 'Antigone'
  join production_manager."user" u on u.id = m.user_id
  join sample_role sr on sr.user_name = u.user_name
  left join lateral (
    select p.role_id
    from production_manager."position" p
    join production_manager.role r on r.id = p.role_id
    where p.user_id = m.user_id
      and p.production_id = m.production_id
      and r.role_title = sr.role_title
    limit 1
  ) held on true
),
month_end as (
  select (date_trunc('month', current_date) + interval '1 month - 1 day')::date as last_day
),
strike as (
  select last_day - (extract(isodow from last_day)::int - 1) as strike_date from month_end
),
new_todo as (
  insert into production_manager.todo
    (production_id, creator_id, creator_role_id, title, status, priority, due_date)
  select
    c.production_id, c.user_id, c.role_id,
    s.title, 'To do', s.priority, strike.strike_date + s.due_day
  from sample s
  join person c on c.user_name = s.creator
  join person a on a.user_name = s.assignee and a.production_id = c.production_id
  cross join strike
  where not exists (
    select 1 from production_manager.todo t
    where t.production_id = c.production_id and t.title = s.title
  )
  order by s.due_day
  returning id, production_id, title
)
insert into production_manager.todo_user_assigned_to
  (production_id, todo_id, user_id, assignee_role_id)
select n.production_id, n.id, a.user_id, a.role_id
from new_todo n
join sample s on s.title = n.title
join person a on a.user_name = s.assignee and a.production_id = n.production_id;

-- Lists Antigone's to-dos. Expect 13 samples, plus any you made yourself.
select
  t.due_date, t.title, t.priority, t.status,
  cu.user_name as assigned_by, cr.role_title as assigned_as,
  au.user_name as assigned_to, ar.role_title as for_role
from production_manager.todo t
join production_manager.production pr on pr.id = t.production_id
join production_manager."user" cu on cu.id = t.creator_id
left join production_manager.role cr on cr.id = t.creator_role_id
left join production_manager.todo_user_assigned_to ua on ua.todo_id = t.id
left join production_manager."user" au on au.id = ua.user_id
left join production_manager.role ar on ar.id = ua.assignee_role_id
where pr.production_name = 'Antigone'
order by t.due_date, t.id;
