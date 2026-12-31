-- Public.leaves is a status board for blind rooms. Author files have their own RLS.
create table public.blind_frames(
 room uuid not null, pos smallint not null, artist text not null default auth.uid(),
 content jsonb not null check(jsonb_typeof(content)='object' and octet_length(content::text)<=740000),
 primary key(room,pos,artist), foreign key(room,pos) references public.leaves(room,pos)
);
alter table public.blind_frames enable row level security;
grant select,insert(room,pos,content),update(content) on public.blind_frames to authenticated;
create policy see_frame on public.blind_frames for select to authenticated using (
 exists(select 1 from public.leaves l where l.room=blind_frames.room and l.pos=blind_frames.pos and l.artist=blind_frames.artist)
 and (artist=(select auth.uid()) or (select count(*) from public.leaves l where l.room=blind_frames.room and l.approved and l.artist is not null)=8)
);
create policy new_frame on public.blind_frames for insert to authenticated with check(
 artist=(select auth.uid()) and exists(select 1 from public.leaves l join public.rooms r on l.room=r.id where l.room=blind_frames.room and l.pos=blind_frames.pos and l.artist=blind_frames.artist and not l.approved and r.info->>'relay'='blind')
);
create policy change_frame on public.blind_frames for update to authenticated using(
 artist=(select auth.uid()) and exists(select 1 from public.leaves l where l.room=blind_frames.room and l.pos=blind_frames.pos and l.artist=blind_frames.artist and not l.approved)
);
create function public.board_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.rooms r where r.id=new.room and r.info->>'relay'='blind') then
   if new.approved and not exists(select 1 from public.blind_frames f where f.room=new.room and f.pos=new.pos and f.artist=new.artist) then raise exception 'Save your blind frame before approval'; end if;
   new.content='{"layout":4,"text":"","by":"","art":8,"bend":245,"alt":"","size":27,"font":"serif","layers":[]}'::jsonb;
 end if;
 return new;
end $$;
create trigger private_board before insert or update on public.leaves for each row execute function public.board_guard();

create function public.save_blind(issue uuid, slot integer, expected integer, artwork jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare v integer;
begin
 update public.leaves l set approved=false where l.room=issue and l.pos=slot and l.artist=(select auth.uid()) and l.revision=expected
 and exists(select 1 from public.rooms r where r.id=issue and r.info->>'relay'='blind') returning revision into v;
 if v is null then raise exception 'This page has changed. Keep a local copy before reloading.'; end if;
 update public.blind_frames set content=artwork where room=issue and pos=slot and artist=auth.uid();
 if not found then insert into public.blind_frames(room,pos,content) values(issue,slot,artwork); end if;
 return v;
end $$;
revoke execute on function public.save_blind(uuid,integer,integer,jsonb) from public;
grant execute on function public.save_blind(uuid,integer,integer,jsonb) to authenticated;

create or replace function public.snapshot() returns trigger language plpgsql security invoker set search_path='' as $$
declare metadata jsonb; parts jsonb;
begin
 select info into strict metadata from public.rooms where id=new.room and owner_id=auth.uid();
 select jsonb_agg((content - 'layers')||jsonb_build_object('layers',
   coalesce((select jsonb_agg(entry order by ord)
      from jsonb_array_elements(content->'layers') with ordinality as a(entry,ord)
      where entry->'hidden'='false'::jsonb),'[]'::jsonb)) order by pos)
 into parts from (
  select l.pos,case when metadata->>'relay'='blind' then f.content else l.content end as content
  from public.leaves l left join public.blind_frames f on f.room=l.room and f.pos=l.pos and f.artist=l.artist
  where l.room=new.room and l.approved and l.artist is not null
 ) as approved_pages where content is not null;
 if coalesce(jsonb_array_length(parts),0)<>8 then raise exception 'All eight pages need approval'; end if;
 new.book=metadata||jsonb_build_object('pages',parts,'id',new.id);
 return new;
end $$;
