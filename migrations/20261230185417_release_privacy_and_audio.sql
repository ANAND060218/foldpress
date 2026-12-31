-- release privacy and audio
-- Only visible layers enter the public reader. Keep private audio out of notes queries.
create or replace function public.snapshot() returns trigger language plpgsql security invoker set search_path='' as $$
declare metadata jsonb; parts jsonb;
begin
 select info into strict metadata from public.rooms where id=new.room and owner_id=auth.uid();
 select jsonb_agg((content - 'layers')||jsonb_build_object('layers',
   coalesce((select jsonb_agg(entry order by ord)
      from jsonb_array_elements(content->'layers') with ordinality as a(entry,ord)
      where entry->'hidden'='false'::jsonb),'[]'::jsonb)) order by pos)
 into parts from public.leaves where room=new.room and approved and artist is not null;
 if coalesce(jsonb_array_length(parts),0)<>8 then raise exception 'All eight pages need approval'; end if;
 new.book=metadata||jsonb_build_object('pages',parts,'id',new.id);
 return new;
end $$;
alter table public.notes add column voice text check (length(voice)<=220000 and voice like 'data:audio/%');
alter table public.notes add column has_voice boolean generated always as (voice is not null) stored;
grant insert(voice) on public.notes to authenticated;

-- Invite-only WebRTC peer negotiation. No media passes through this table.
create table public.peers(
 id uuid primary key, room uuid not null references public.rooms(id), member text not null default auth.uid(),
 byline text not null check(length(byline) between 1 and 40), heartbeat timestamptz not null default clock_timestamp()
);
create index peer_room on public.peers(room,heartbeat);
alter table public.peers enable row level security;
grant select,insert(id,room,byline),update(heartbeat),delete on public.peers to authenticated;
create policy participant_visible on public.peers for select to authenticated using(room in (select id from public.rooms));
create policy participant_self on public.peers for all to authenticated using(member=(select auth.uid()) and room in (select id from public.rooms)) with check(member=(select auth.uid()) and room in (select id from public.rooms));
create policy stale_peers on public.peers for delete to authenticated using(heartbeat < now()-interval '3 minutes' and room in (select id from public.rooms));

create table public.peer_offers(
 sender uuid references public.peers(id) on delete cascade, recipient uuid references public.peers(id) on delete cascade,
 offer text not null check(length(offer)<18000), primary key(sender,recipient)
);
alter table public.peer_offers enable row level security;
grant select,insert on public.peer_offers to authenticated;
create policy send_sdp on public.peer_offers for insert to authenticated with check(exists(
 select 1 from public.peers s join public.peers r on r.room=s.room
 where s.id=sender and r.id=recipient and s.member=auth.uid() and s.room in (select id from public.rooms)));
create policy accept_sdp on public.peer_offers for select to authenticated using(recipient in (select id from public.peers where member=auth.uid() and room in (select id from public.rooms)));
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
