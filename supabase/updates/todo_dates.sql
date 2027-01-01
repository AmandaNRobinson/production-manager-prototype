-- Moves Antigone's sample to-dos to January 2027, to match the sample events. For
-- a database where seed_todos.sql was run before it used that month.
--
-- It only changes due dates, and only on the samples that are still due before
-- 2027. To-dos you made yourself, and any without a due date, stay as they are.
-- Running it twice is safe.

with strike as (
  select date '2027-01-25' as strike_date
),
-- The same days as in seed_todos.sql.
sample (title, due_day) as (values
  ('Post cast list',              -24),
  ('Order lumber',                -23),
  ('Post rehearsal schedule',     -20),
  ('Submit set drawings',         -18),
  ('Send measurement sheet',      -17),
  ('Finish light plot draft',     -13),
  ('Approve scenic budget',       -11),
  ('Approve props budget',        -11), -- its earlier name
  ('Finalize costume renderings', -10),
  ('Confirm co-op pickup',         -9),
  ('Review lighting plot',         -8),
  ('Send rehearsal report',        -7),
  ('Plan strike assignments',      -3),
  ('Return borrowed costumes',      0)
)
update production_manager.todo t
set due_date = strike.strike_date + s.due_day
from sample s, strike, production_manager.production pr
where pr.production_name = 'Antigone'
  and t.production_id = pr.id
  and t.title = s.title
  and t.due_date < date '2027-01-01';

-- Lists Antigone's to-dos with their dates.
select t.due_date, t.title, t.status
from production_manager.todo t
join production_manager.production pr on pr.id = t.production_id
where pr.production_name = 'Antigone'
order by t.due_date, t.id;
