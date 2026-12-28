-- The tables. Run this first, in an empty Supabase project.

create schema if not exists production_manager;

-- People and productions ----------------------------------------------------

create table production_manager."user" (
  id bigint generated always as identity primary key,
  user_name text not null unique,
  first_name text not null,
  last_name text not null,
  -- The login this person uses. Blank until their account is linked.
  auth_id uuid unique references auth.users (id) on delete set null,
  -- Set by a trigger when their login is deleted (see 03_functions.sql).
  account_deleted boolean not null default false
);

create table production_manager.production (
  id bigint generated always as identity primary key,
  production_name text not null,
  start_date date,
  end_date date
);

create table production_manager.production_member (
  user_id bigint not null references production_manager."user" (id) on delete cascade,
  production_id bigint not null references production_manager.production (id) on delete cascade,
  date_joined timestamptz not null default now(),
  -- Set this instead of deleting someone, so their name and work are kept.
  has_left boolean not null default false,
  primary key (user_id, production_id)
);

-- Departments and roles -----------------------------------------------------

create table production_manager.department (
  id bigint generated always as identity primary key,
  department_name text not null
);

create table production_manager.rank (
  id bigint generated always as identity primary key,
  rank_name text not null,
  rank_level smallint not null -- higher means more senior
);

create table production_manager.role (
  id bigint generated always as identity primary key,
  rank_id bigint not null references production_manager.rank (id),
  department_id bigint references production_manager.department (id),
  role_title text not null
);

create table production_manager.production_department (
  production_id bigint not null references production_manager.production (id) on delete cascade,
  department_id bigint not null references production_manager.department (id) on delete cascade,
  primary key (production_id, department_id)
);

create table production_manager.production_role (
  production_id bigint not null references production_manager.production (id) on delete cascade,
  role_id bigint not null references production_manager.role (id) on delete cascade,
  primary key (production_id, role_id)
);

-- Who holds which role in which production.
create table production_manager."position" (
  user_id bigint not null,
  production_id bigint not null,
  role_id bigint not null,
  primary key (user_id, production_id, role_id),
  foreign key (production_id, role_id)
    references production_manager.production_role (production_id, role_id) on delete cascade,
  foreign key (user_id, production_id)
    references production_manager.production_member (user_id, production_id) on delete cascade
);

-- Documents -----------------------------------------------------------------

create table production_manager.document (
  id bigint generated always as identity primary key,
  production_id bigint not null references production_manager.production (id) on delete cascade,
  creator_id bigint not null,
  created_at timestamptz not null default now(),
  last_edited timestamptz not null default now(),
  name text,
  -- What the rest of the production can do.
  public_permission text not null default 'edit'
    constraint document_public_permission_check
    check (public_permission in ('none', 'view', 'edit')),
  document_type text not null,
  -- Lets the tables below point to both columns, so a document's rows, columns
  -- and shares are always in the same production as the document.
  constraint document_id_production_id_key unique (id, production_id),
  -- No "on delete", so nobody can be deleted while they have documents.
  constraint document_creator_fkey foreign key (creator_id, production_id)
    references production_manager.production_member (user_id, production_id)
);

create table production_manager.document_department (
  production_id bigint not null,
  document_id bigint not null,
  department_id bigint not null,
  primary key (production_id, document_id, department_id),
  foreign key (document_id, production_id)
    references production_manager.document (id, production_id) on delete cascade,
  foreign key (production_id, department_id)
    references production_manager.production_department (production_id, department_id)
);

create table production_manager.document_column (
  id bigint generated always as identity,
  document_id bigint not null,
  production_id bigint not null,
  column_title text,
  position smallint not null,
  -- A name the app looks for, such as 'status'. Blank for custom columns.
  field_key text,
  -- What kind of values it holds, which decides how cells are edited and sorted.
  column_type text not null default 'text'
    constraint document_column_type_check
    check (column_type in ('text', 'long_text', 'number', 'date', 'dropdown',
                           'checkbox', 'checkbox_progress', 'person')),
  -- The choices in a dropdown, in order: ["Palace", "Upstage"]
  options jsonb not null default '[]'
    constraint document_column_options_check
    check (jsonb_typeof(options) = 'array'),
  primary key (id, document_id, production_id),
  foreign key (document_id, production_id)
    references production_manager.document (id, production_id) on delete cascade
);

create unique index document_column_field_key_unique
  on production_manager.document_column (document_id, field_key);

create table production_manager.document_row (
  id bigint generated always as identity,
  production_id bigint not null,
  document_id bigint not null,
  position smallint not null,
  primary key (id, production_id, document_id),
  foreign key (document_id, production_id)
    references production_manager.document (id, production_id) on delete cascade
);

-- The value where one row and one column meet.
create table production_manager.document_cell (
  production_id bigint not null,
  document_id bigint not null,
  column_id bigint not null,
  row_id bigint not null,
  value varchar,
  primary key (production_id, document_id, column_id, row_id),
  foreign key (column_id, document_id, production_id)
    references production_manager.document_column (id, document_id, production_id) on delete cascade,
  foreign key (row_id, production_id, document_id)
    references production_manager.document_row (id, production_id, document_id) on delete cascade
);

-- Extra access for a department, on top of public_permission.
create table production_manager.document_department_share (
  production_id bigint not null,
  document_id bigint not null,
  department_id bigint not null,
  -- The lowest rank it's shared with. Blank means the whole department.
  rank_id bigint references production_manager.rank (id) on delete cascade,
  permission text not null,
  primary key (production_id, document_id, department_id),
  foreign key (document_id, production_id)
    references production_manager.document (id, production_id) on delete cascade,
  foreign key (production_id, department_id)
    references production_manager.production_department (production_id, department_id) on delete cascade
);

-- Extra access for one person.
create table production_manager.document_user_share (
  production_id bigint not null,
  document_id bigint not null,
  user_id bigint not null,
  permission text not null default 'view' check (permission in ('view', 'edit')),
  primary key (production_id, document_id, user_id),
  foreign key (document_id, production_id)
    references production_manager.document (id, production_id) on delete cascade,
  foreign key (user_id, production_id)
    references production_manager.production_member (user_id, production_id) on delete cascade
);

-- Links: a row can point to a row in another document, and show its values.
alter table production_manager.document_row
  add column source_document_id bigint,
  add column source_row_id bigint,
  add constraint document_row_source_fkey
    foreign key (source_row_id, production_id, source_document_id)
    references production_manager.document_row (id, production_id, document_id)
    on delete set null (source_row_id, source_document_id),
  add constraint document_row_source_complete
    check ((source_row_id is null) = (source_document_id is null)),
  add constraint document_row_not_own_source
    check (source_row_id <> id);

create index document_row_source_idx
  on production_manager.document_row (source_row_id);
