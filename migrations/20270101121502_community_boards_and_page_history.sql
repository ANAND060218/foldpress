-- A directory advertises a prompt and open slot numbers. A successful claim
-- joins the room. Opening a room opts it into host review permanently.
alter table public.rooms add column is_open boolean not null default false,
 add column prompt text not null default '' check(char_length(prompt)<=140),
 add column one_slot boolean not null default false,
 add column review_required boolean not null default false,
 add constraint open_prompt check(not is_open or length(btrim(prompt))>0);
grant update(is_open,prompt,one_slot) on public.rooms to authenticated;
alter table public.leaves add column host_ok boolean not null default false;
create function private.board_settings() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.is_open then new.review_required=true; end if;
 if new.one_slot and exists(select 1 from public.leaves where room=new.id and artist is not null group by artist having count(*)>1) then
   raise exception 'Release duplicate page claims before enabling one slot per person';
 end if;
 if old.is_open and not new.is_open then new.code=gen_random_uuid(); end if;
 return new;
end $$;
create trigger configure_board before update on public.rooms for each row execute function private.board_settings();
create function public.open_boards() returns table(id uuid,prompt text,one_slot boolean,slots smallint[],blind boolean)
 language sql stable security definer set search_path='' as $$
 select r.id,r.prompt,r.one_slot,array(select l.pos from public.leaves l where l.room=r.id and l.artist is null order by l.pos),coalesce(r.info->>'relay'='blind',false)
 from public.rooms r where r.is_open order by r.created desc limit 100
$$;
revoke all on function public.open_boards() from public;
grant execute on function public.open_boards() to anon,authenticated;

create function private.join_board(issue uuid,slot integer) returns boolean language plpgsql security definer set search_path='' as $$
declare actor text:=auth.uid(); invitation uuid;
begin
 if actor is null or slot not between 0 and 7 then raise exception 'Sign in and select a slot'; end if;
 select code into strict invitation from public.rooms where id=issue and is_open for update;
 insert into public.passes(member,code) values(actor,invitation) on conflict do nothing;
 update public.leaves set artist=actor where room=issue and pos=slot and artist is null;
 if not found then raise exception 'Slot already claimed'; end if;
 return true;
end $$;
revoke all on function private.join_board(uuid,integer) from public;
grant execute on function private.join_board(uuid,integer) to authenticated;
create function public.claim_board(issue uuid,slot integer) returns boolean language sql security invoker set search_path='' as $$
 select private.join_board(issue,slot)
$$;
revoke all on function public.claim_board(uuid,integer) from public;
grant execute on function public.claim_board(uuid,integer) to authenticated;

-- A separate partial unique key also protects direct PATCHes and simultaneous tabs.
alter table public.leaves add column limited boolean not null default false;
create unique index single_seat on public.leaves(room,artist) where limited and artist is not null;
create function private.sync_limit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.leaves set limited=new.one_slot where room=new.id and limited<>new.one_slot;
 return null;
end $$;
revoke all on function private.sync_limit() from public;
create trigger sync_limit after update of one_slot on public.rooms for each row when (old.one_slot is distinct from new.one_slot) execute function private.sync_limit();
drop trigger page_revision on public.leaves;
create or replace function public.guard_page() returns trigger language plpgsql security invoker set search_path='' as $$
declare owner text; single_slot boolean;
begin
 select owner_id,one_slot into strict owner,single_slot from public.rooms where id=new.room;
 if new.host_ok is distinct from old.host_ok then
  if owner<>auth.uid() or not old.approved or old.artist is null then raise exception 'Only host can review finished pages'; end if;
  new.revision=old.revision+1;
  return new;
 end if;
 if new.limited<>old.limited then return new; end if;
 if old.artist is null and new.artist is null then raise exception 'Claim the page first'; end if;
 new.limited=single_slot;
 if new.artist is distinct from old.artist then new.content=old.content; end if;
 if new.artist is null and old.artist<>auth.uid() and owner=auth.uid() then
  new.content='{"layout":4,"text":"","by":"","art":8,"bend":245,"alt":"","size":27,"font":"serif","layers":[]}'::jsonb;
 end if;
 if new.content is distinct from old.content or new.artist is distinct from old.artist then new.approved=false; end if;
 new.host_ok=false;
 new.revision=old.revision+1;
 return new;
end $$;
create trigger page_revision before update on public.leaves for each row execute function public.guard_page();

create function private.moderate(issue uuid,slot integer,expected integer,archive boolean) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.rooms where id=issue and owner_id=auth.uid() and review_required) then raise exception 'Host required'; end if;
 if archive then
   update public.leaves set artist=null where room=issue and pos=slot and revision=expected and artist is not null and artist<>auth.uid();
 else
   update public.leaves set host_ok=true where room=issue and pos=slot and revision=expected and approved and not host_ok;
 end if;
 if not found then raise exception 'Refresh the page before moderating'; end if;
 return true;
end $$;
revoke all on function private.moderate(uuid,integer,integer,boolean) from public;
grant execute on function private.moderate(uuid,integer,integer,boolean) to authenticated;
create function public.review_page(issue uuid,slot integer,expected integer,archive boolean) returns boolean language sql security invoker set search_path='' as $$
 select private.moderate(issue,slot,expected,archive)
$$;
revoke all on function public.review_page(uuid,integer,integer,boolean) from public;
grant execute on function public.review_page(uuid,integer,integer,boolean) to authenticated;

create function private.review_gate() returns trigger language plpgsql security definer set search_path='' as $$
declare required boolean;
begin
 select review_required into strict required from public.rooms where id=new.room and owner_id=auth.uid() for update;
 perform 1 from public.leaves where room=new.room order by pos for update;
 if required and (select count(*) from public.leaves where room=new.room and host_ok and approved)<>8 then raise exception 'Host must review all eight pages'; end if;
 return new;
end $$;
revoke all on function private.review_gate() from public;
create trigger before_release before insert on public.editions for each row execute function private.review_gate();

create table public.page_versions(
 id bigint generated always as identity primary key, room uuid not null, pos smallint not null,
 artist text not null, content jsonb not null, saved_at timestamptz not null default now(),
 foreign key(room,pos) references public.leaves(room,pos) on delete cascade
);
create index page_versions_recent on public.page_versions(room,pos,artist,id desc);
alter table public.page_versions enable row level security;
grant select on public.page_versions to authenticated;
create policy own_versions on public.page_versions for select to authenticated using(artist=(select auth.uid()) and room in (select id from public.rooms));
create function private.save_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.artist is null or old.content=new.content then return null; end if;
 insert into public.page_versions(room,pos,artist,content) values(old.room,old.pos,old.artist,old.content);
 delete from public.page_versions where id in (select id from public.page_versions
 where room=old.room and pos=old.pos and artist=old.artist order by id desc offset 5);
 return null;
end $$;
revoke all on function private.save_version() from public;
create trigger previous_page after update on public.leaves for each row execute function private.save_version();
create trigger previous_blind after update on public.blind_frames for each row execute function private.save_version();
