-- Per-member page claim limit (1..8, default 1) and host-approved Open Board join requests.
alter table public.rooms
  add column max_per_member smallint not null default 1 check (max_per_member between 1 and 8);

update public.rooms set max_per_member = case when one_slot then 1 else 8 end;

grant update(max_per_member) on public.rooms to authenticated;

create or replace function private.board_settings() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.is_open then new.review_required=true; end if;
 if new.max_per_member is distinct from old.max_per_member then
   new.one_slot = (new.max_per_member = 1);
 elsif new.one_slot is distinct from old.one_slot then
   new.max_per_member = case when new.one_slot then 1 else 8 end;
 end if;
 if exists(select 1 from public.leaves where room=new.id and artist is not null group by artist having count(*) > new.max_per_member) then
   raise exception 'Release extra page claims before lowering the per-member limit';
 end if;
 if old.is_open and not new.is_open then new.code=gen_random_uuid(); end if;
 return new;
end $$;

create or replace function public.guard_page() returns trigger language plpgsql security invoker set search_path='' as $$
declare owner text; single_slot boolean; limit_n integer; current_n integer;
begin
 select owner_id, one_slot, max_per_member into strict owner, single_slot, limit_n from public.rooms where id=new.room;
 if new.host_ok is distinct from old.host_ok then
  if owner<>auth.uid() or not old.approved or old.artist is null then raise exception 'Only host can review finished pages'; end if;
  new.revision=old.revision+1;
  return new;
 end if;
 if old.artist is null and new.artist is null then raise exception 'Claim the page first'; end if;
 if new.artist is not null and new.artist is distinct from old.artist then
  select count(*) into current_n from public.leaves where room=new.room and artist=new.artist;
  if current_n >= limit_n then raise exception 'Page limit reached (% per member)', limit_n; end if;
 end if;
 new.limited=single_slot;
 if new.artist is distinct from old.artist then new.content=old.content; end if;
 if new.artist is null and old.artist<>auth.uid() and owner=auth.uid() then
  new.content='{"layout":4,"text":"","by":"","art":8,"bend":245,"alt":"","size":27,"font":"serif","layers":[]}'::jsonb;
  new.host_ok=false;
 end if;
 if new.content is distinct from old.content or new.artist is distinct from old.artist then new.approved=false; new.host_ok=false; end if;
 new.revision=old.revision+1;
 return new;
end $$;

create table public.board_requests(
 id uuid primary key default gen_random_uuid(),
 room uuid not null references public.rooms(id) on delete cascade,
 pos smallint not null check (pos between 0 and 7),
 requester text not null default auth.uid(),
 byline text not null check (length(btrim(byline)) between 1 and 40),
 status text not null default 'pending' check (status in ('pending','approved','declined')),
 created timestamptz not null default now(),
 unique(room, pos, requester)
);
alter table public.board_requests enable row level security;
grant select on public.board_requests to authenticated;

create policy read_requests on public.board_requests for select to authenticated using (
 requester = (select auth.uid())
 or room in (select id from public.rooms where owner_id = (select auth.uid()))
);

create function public.request_board_slot(issue uuid, slot integer, display_name text)
 returns uuid language plpgsql security definer set search_path='' as $$
declare actor text := auth.uid(); req_id uuid; clean_name text;
begin
 if actor is null or slot not between 0 and 7 then raise exception 'Sign in and choose a page'; end if;
 clean_name := left(coalesce(nullif(btrim(display_name), ''), 'Artist'), 40);
 if not exists(select 1 from public.rooms where id = issue and is_open) then
  raise exception 'This board is not open for requests';
 end if;
 if not exists(select 1 from public.leaves where room = issue and pos = slot and artist is null) then
  raise exception 'That page is already taken';
 end if;
 insert into public.board_requests(room, pos, requester, byline, status)
 values (issue, slot, actor, clean_name, 'pending')
 on conflict (room, pos, requester) do update
 set byline = excluded.byline, status = 'pending', created = now()
 returning id into req_id;
 return req_id;
end $$;
revoke all on function public.request_board_slot(uuid, integer, text) from public;
grant execute on function public.request_board_slot(uuid, integer, text) to authenticated;

create function public.review_board_request(req_id uuid, accept boolean)
 returns boolean language plpgsql security definer set search_path='' as $$
declare req public.board_requests%rowtype; rm public.rooms%rowtype; cnt integer;
begin
 select * into strict req from public.board_requests where id = req_id for update;
 select * into strict rm from public.rooms where id = req.room and owner_id = auth.uid() for update;
 if req.status <> 'pending' then raise exception 'Request already reviewed'; end if;
 if not accept then
  update public.board_requests set status = 'declined' where id = req_id;
  return false;
 end if;
 select count(*) into cnt from public.leaves where room = rm.id and artist = req.requester;
 if cnt >= rm.max_per_member then
  raise exception 'This member already reached the limit (% per member)', rm.max_per_member;
 end if;
 insert into public.passes(member, code) values (req.requester, rm.code) on conflict do nothing;
 update public.leaves
 set artist = req.requester,
     approved = false,
     host_ok = false,
     content = case when coalesce(btrim(content->>'by'), '') = '' then jsonb_set(content, '{by}', to_jsonb(req.byline)) else content end
 where room = rm.id and pos = req.pos and artist is null;
 if not found then
  raise exception 'That page was already claimed';
 end if;
 update public.board_requests set status = 'approved' where id = req_id;
 return true;
end $$;
revoke all on function public.review_board_request(uuid, boolean) from public;
grant execute on function public.review_board_request(uuid, boolean) to authenticated;
