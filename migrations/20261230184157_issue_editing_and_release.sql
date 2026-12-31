-- issue editing and release
-- Non-recursive access checks. A pass grants access only while the room's random code matches.
create table public.passes(
  member text not null default auth.uid(), code uuid not null, primary key(member,code)
);
alter table public.passes enable row level security;
grant select,insert,delete on public.passes to authenticated;
create policy own_pass on public.passes for all to authenticated using (member=(select auth.uid())) with check (member=(select auth.uid()));

create table public.rooms(
 id uuid primary key default gen_random_uuid(),
 owner_id text not null default auth.uid(),
 code uuid not null unique default gen_random_uuid(),
 info jsonb not null check (jsonb_typeof(info)='object' and octet_length(info::text)<1500),
 created timestamptz not null default now()
);
alter table public.rooms enable row level security;
grant select,insert(info),update(code) on public.rooms to authenticated;
create policy host_room on public.rooms for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
create policy guest_room on public.rooms for select to authenticated using(code in (select code from public.passes));

create table public.leaves(
 room uuid not null references public.rooms(id), pos smallint not null check(pos between 0 and 7),
 artist text, revision integer not null default 0, approved boolean not null default false,
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=740000),
 primary key(room,pos)
);
alter table public.leaves enable row level security;
grant select,insert(room,pos,content),update(artist,approved,content) on public.leaves to authenticated;
create policy read_pages on public.leaves for select to authenticated using (room in (select id from public.rooms));
create policy seed_pages on public.leaves for insert to authenticated with check (room in (select id from public.rooms where owner_id=(select auth.uid())));
create policy edit_pages on public.leaves for update to authenticated using(room in (select id from public.rooms) and (artist is null or artist=(select auth.uid()))) with check(room in (select id from public.rooms) and (artist is null or artist=(select auth.uid())));

create function public.guard_page() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.artist is null and new.artist is null then raise exception 'Claim the page first'; end if;
 if new.content is distinct from old.content or new.artist is distinct from old.artist then new.approved=false; end if;
 if new.artist is null then
   new.content='{"layout":4,"text":"","by":"","art":8,"bend":245,"alt":"","size":27,"font":"serif","layers":[]}'::jsonb;
 end if;
 new.revision=old.revision+1;
 return new;
end $$;
create trigger page_revision before update on public.leaves for each row execute function public.guard_page();

create table public.notes(
 id uuid primary key default gen_random_uuid(), room uuid not null references public.rooms(id),
 member text not null default auth.uid(), byline text not null check(length(byline)<=40),
 pos smallint check(pos between 0 and 7), body text not null check(length(body) between 1 and 1200),
 created timestamptz not null default clock_timestamp()
);
create index notes_recent on public.notes(room,created desc);
alter table public.notes enable row level security;
grant select,insert(room,byline,pos,body),delete on public.notes to authenticated;
create policy room_notes on public.notes for select to authenticated using(room in (select id from public.rooms));
create policy write_note on public.notes for insert to authenticated with check(member=(select auth.uid()) and room in (select id from public.rooms));
create policy remove_note on public.notes for delete to authenticated using(member=(select auth.uid()) and room in (select id from public.rooms));

create table public.editions(
 id uuid primary key default gen_random_uuid(), room uuid not null references public.rooms(id), 
 book jsonb not null, created timestamptz not null default now()
);
alter table public.editions enable row level security;
grant select on public.editions to anon,authenticated;
grant insert(room),delete on public.editions to authenticated;
create policy public_reader on public.editions for select to anon,authenticated using (book is not null);
create policy host_releases on public.editions for insert to authenticated with check(room in (select id from public.rooms where owner_id=(select auth.uid())));
create policy withdraw_release on public.editions for delete to authenticated using(room in (select id from public.rooms where owner_id=(select auth.uid())) or room in (select room from public.leaves where artist=(select auth.uid())));

create function public.snapshot() returns trigger language plpgsql security invoker set search_path='' as $$
declare metadata jsonb; parts jsonb;
begin
 select info into strict metadata from public.rooms where id=new.room and owner_id=auth.uid();
 perform 1 from public.leaves where room=new.room order by pos for update;
 select jsonb_agg(content order by pos) into parts from public.leaves where room=new.room and approved and artist is not null;
 if coalesce(jsonb_array_length(parts),0)<>8 then raise exception 'All eight pages need approval'; end if;
 new.book=metadata||jsonb_build_object('pages',parts,'id',new.id);
 return new;
end $$;
create trigger release before insert on public.editions for each row execute function public.snapshot();

create function public.make_issue(details jsonb, pages jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare issue uuid;
begin
 if jsonb_array_length(pages) is distinct from 8 then raise exception 'Eight pages required'; end if;
 insert into public.rooms(info) values (details) returning id into issue;
 insert into public.leaves(room,pos,content) select issue,j,pages->j from generate_series(0,7) j;
 return issue;
end $$;
grant execute on function public.make_issue(jsonb,jsonb) to authenticated;
--
-- Write your SQL in this file before you apply or deploy it. A file that holds
-- only comments is still recorded as applied, and adding SQL to it afterwards
-- fails with a checksum mismatch.
--
-- Example: a table that each signed-in user can read and write only their own
-- rows of. Uncomment it and change the names, or replace it.
-- - A new table has no grants, so Data API requests to it fail with
--   permission denied until you grant a role.
-- - Keep row level security on, with a policy for each operation that you
--   grant. Grant anon only what signed-out visitors may read or write.
--
-- create table public.notes (
--   id       bigint generated always as identity primary key,
--   owner_id text not null default auth.uid(),
--   body     text not null
-- );
-- create index notes_owner_idx on public.notes (owner_id);
-- alter table public.notes enable row level security;
--
-- create policy "notes_select_own" on public.notes for select
--   to authenticated using ((select auth.uid()) = owner_id);
-- create policy "notes_insert_own" on public.notes for insert
--   to authenticated with check ((select auth.uid()) = owner_id);
-- create policy "notes_update_own" on public.notes for update
--   to authenticated using ((select auth.uid()) = owner_id)
--   with check ((select auth.uid()) = owner_id);
-- create policy "notes_delete_own" on public.notes for delete
--   to authenticated using ((select auth.uid()) = owner_id);
--
-- grant select, insert, update, delete on public.notes to authenticated;
