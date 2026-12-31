-- Trust the Data API's verified JWT, never an id from the request body.
create function public.assist_caller() returns text language sql stable security invoker
set search_path = '' as $$ select auth.uid()::text $$;
revoke all on function public.assist_caller() from public,anon;
grant execute on function public.assist_caller() to authenticated;

-- Only the server may reserve a call. No prompt, response or page is stored.
create table public.assist_slots (
  slot integer primary key check (slot between 1 and 100),
  member text not null,
  turn integer not null check (turn between 1 and 8),
  unique(member,turn)
);
alter table public.assist_slots enable row level security;
revoke all on public.assist_slots from public,anon,authenticated;
grant select,insert on public.assist_slots to service_role;

create function public.reserve_assist(caller text, ceiling integer) returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
declare n integer; m integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(4310876);
  select count(*) + 1, count(*) filter (where member=caller) + 1
  into n,m from public.assist_slots;
  if n > least(ceiling,100) or m > 8 then return false; end if;
  insert into public.assist_slots values(n,caller,m);
  return true;
end $$;
revoke all on function public.reserve_assist(text,integer) from public,anon,authenticated;
grant execute on function public.reserve_assist(text,integer) to service_role;
