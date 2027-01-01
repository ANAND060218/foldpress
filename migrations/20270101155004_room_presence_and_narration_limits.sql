-- Keep narration usage separate from the existing Gemma ledger.
create table public.narration_slots (
  slot smallint primary key check (slot between 1 and 100),
  member text not null,
  turn smallint not null check(turn between 1 and 24),
  unique(member,turn)
);
alter table public.narration_slots enable row level security;
revoke all on public.narration_slots from public,anon,authenticated;
grant select,insert on public.narration_slots to service_role;
create function public.reserve_narration(caller text) returns boolean
language plpgsql volatile security invoker set search_path='' as $$
declare n int; m int;
begin
 perform pg_catalog.pg_advisory_xact_lock(4310877);
 select count(*)+1,count(*) filter(where member=caller)+1 into n,m from public.narration_slots;
 if n>100 or m>24 then return false; end if;
 insert into public.narration_slots values(n,caller,m);
 return true;
end $$;
revoke all on function public.reserve_narration(text) from public,anon,authenticated;
grant execute on function public.reserve_narration(text) to service_role;

-- One current pointer and a small, temporary sketch overlay per member per room.
create table public.live_pointers (
 room uuid not null references public.rooms(id) on delete cascade,
 member text not null default auth.uid(),
 pos smallint not null check(pos between 0 and 7),
 nickname text not null check(length(nickname) between 1 and 25 and position('@' in nickname)=0),
 x smallint not null check(x between 0 and 420), y smallint not null check(y between 0 and 594),
 strokes jsonb not null default '[]' check(jsonb_typeof(strokes)='array' and octet_length(strokes::text)<=24000),
 touched timestamptz not null default now(),
 primary key(room,member)
);
alter table public.live_pointers enable row level security;
revoke all on public.live_pointers from public,anon,authenticated;
grant select,insert(room,pos,nickname,x,y,strokes),update(pos,nickname,x,y,strokes),delete on public.live_pointers to authenticated;
create function public.touch_pointer() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.touched=now();
 return new;
end $$;
create trigger set_pointer_time before update on public.live_pointers for each row execute function public.touch_pointer();
create policy room_pointers on public.live_pointers for select to authenticated
using ((member=(select auth.uid()) or touched>now()-interval '10 seconds') and room in
 (select id from public.rooms where info->>'relay' is distinct from 'blind'));
create policy my_pointers on public.live_pointers for all to authenticated
using(member=(select auth.uid()) and room in (select id from public.rooms where info->>'relay' is distinct from 'blind'))
with check(member=(select auth.uid()) and room in (select id from public.rooms where info->>'relay' is distinct from 'blind'));
create function public.sync_pointer(r uuid,p integer,n text,px integer,py integer,ink jsonb)
returns table(who text,label text,xpos smallint,ypos smallint,marks jsonb)
language plpgsql volatile security invoker set search_path='' as $$
begin
 insert into public.live_pointers(room,pos,nickname,x,y,strokes)
 values(r,p,n,px,py,ink) on conflict(room,member) do update
 set pos=excluded.pos,nickname=excluded.nickname,x=excluded.x,y=excluded.y,strokes=excluded.strokes;
 return query select t.member,t.nickname,t.x,t.y,t.strokes from public.live_pointers t
 where t.room=r and t.pos=p and t.member<>auth.uid() and t.touched>now()-interval '6 seconds'
 order by t.touched desc limit 12;
end $$;
revoke all on function public.sync_pointer(uuid,integer,text,integer,integer,jsonb) from public,anon;
grant execute on function public.sync_pointer(uuid,integer,text,integer,integer,jsonb) to authenticated;
