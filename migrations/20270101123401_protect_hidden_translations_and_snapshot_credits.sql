-- A translation may have been saved before a text layer was hidden or removed.
-- Retain only translations of visible content in the frozen reader copy.
create function private.published_text() returns trigger language plpgsql security invoker set search_path='' as $$
declare p jsonb; item record; clean jsonb; i integer;
begin
 for i in 0..7 loop
  p=new.book->'pages'->i;
  if jsonb_typeof(p->'tracks')='object' then
    for item in select * from jsonb_each(p->'tracks') loop
      select coalesce(jsonb_agg(t),'[]'::jsonb) into clean from jsonb_array_elements(item.value->'layers') t
      where exists(select 1 from jsonb_array_elements(p->'layers') visible
       where visible->>'id'=t->>'id' and visible->>'kind' in ('bubble','text') and visible->'hidden'='false'::jsonb);
      new.book=jsonb_set(new.book,array['pages',i::text,'tracks',item.key,'layers'],clean);
    end loop;
  end if;
 end loop;
 return new;
end $$;
create trigger scrub_translations before insert on public.editions for each row execute function private.published_text();

