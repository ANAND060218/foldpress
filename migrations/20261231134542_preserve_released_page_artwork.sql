-- A change of custody never changes the artwork or approves a revision.
create or replace function public.guard_page() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.artist is null and new.artist is null then raise exception 'Claim the page first'; end if;
 if new.artist is distinct from old.artist then new.content=old.content; end if;
 if new.content is distinct from old.content or new.artist is distinct from old.artist then new.approved=false; end if;
 new.revision=old.revision+1;
 return new;
end $$;
