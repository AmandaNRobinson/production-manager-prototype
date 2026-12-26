-- Deletes guests who visited more than 30 days ago. Supabase never does this
-- itself. Run it now and then while the demo is open. Accounts that people
-- signed up for aren't touched.
--
-- If a guest somehow made a document, this stops without deleting anything.

do $$
begin
  -- The person goes first. Deleting the login first would clear auth_id, and
  -- leave no way to tell that they were a guest.
  delete from production_manager."user"
  where auth_id in (
    select id from auth.users
    where is_anonymous and created_at < now() - interval '30 days'
  );

  delete from auth.users
  where is_anonymous and created_at < now() - interval '30 days';
end $$;

select count(*) as guests_left from auth.users where is_anonymous;
