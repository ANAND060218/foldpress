-- Allow only the room creator (owner_id = auth.uid()) to delete a shared room.
-- Contributors keep read-only access to the room row and cannot delete it even via direct API calls.
do $$
declare
  fk record;
begin
  -- Cascade-delete child rows referencing public.rooms(id)
  for fk in
    select con.conname, tbl.relname as table_name
    from pg_constraint con
    join pg_class tbl on tbl.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = tbl.relnamespace
    where con.contype = 'f'
      and con.confrelid = 'public.rooms'::regclass
      and nsp.nspname = 'public'
      and tbl.relname in ('leaves', 'notes', 'editions', 'peers')
      and con.confdeltype <> 'c'
  loop
    execute format('alter table public.%I drop constraint %I', fk.table_name, fk.conname);
    execute format(
      'alter table public.%I add constraint %I foreign key (room) references public.rooms(id) on delete cascade',
      fk.table_name, fk.conname
    );
  end loop;

  -- Cascade-delete blind_frames referencing public.leaves(room, pos)
  for fk in
    select con.conname
    from pg_constraint con
    join pg_class tbl on tbl.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = tbl.relnamespace
    where con.contype = 'f'
      and con.confrelid = 'public.leaves'::regclass
      and nsp.nspname = 'public'
      and tbl.relname = 'blind_frames'
      and con.confdeltype <> 'c'
  loop
    execute format('alter table public.blind_frames drop constraint %I', fk.conname);
    execute format(
      'alter table public.blind_frames add constraint %I foreign key (room, pos) references public.leaves(room, pos) on delete cascade',
      fk.conname
    );
  end loop;
end $$;

-- Grant DELETE on public.rooms to authenticated users.
-- RLS already restricts DELETE strictly to host_room: owner_id = (select auth.uid()).
grant delete on public.rooms to authenticated;
