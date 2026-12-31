alter table public.leaves add column approved_on timestamptz;
create function public.mark_approval() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.approved and not old.approved then new.approved_on=clock_timestamp(); end if;
 if not new.approved then new.approved_on=null; end if;
 return new;
end $$;
create trigger stamp_approval before update on public.leaves for each row execute function public.mark_approval();
create function public.reveal_delay(issue uuid) returns integer language sql security invoker set search_path='' as $$
 select case when count(*)=8 then greatest(0,round(1000*extract(epoch from (max(approved_on) + interval '6 seconds' - clock_timestamp())))::integer) else null end
 from public.leaves where room=issue and approved
$$;
revoke execute on function public.reveal_delay(uuid) from public;
grant execute on function public.reveal_delay(uuid) to authenticated;
