-- Existing links stay readable by exact ID but are never retroactively listed.
create schema if not exists private;
grant usage on schema private to anon,authenticated;
alter table public.editions
 add column visibility text not null default 'unlisted' check(visibility in ('unlisted','public')),
 add column share_mode text not null default 'book' check(share_mode in ('book','book_print','book_video')),
 add column theme_tag text not null default 'Everyday' check(theme_tag in ('Everyday','Comics','Memoir','Poetry','Travel','Campus','Food','Art')),
 add column likes_count integer not null default 0,
 add column remix_count integer not null default 0,
 add column published_at timestamptz not null default now();
update public.editions set published_at=created,share_mode='book_print';
create index editions_room_fkey_idx on public.editions(room);
create index offers_recipient_idx on public.peer_offers(recipient);
create index shelf_latest on public.editions(visibility,published_at desc);
create index shelf_likes on public.editions(visibility,likes_count desc);
create index shelf_remixes on public.editions(visibility,remix_count desc);
grant insert(visibility,share_mode,theme_tag) on public.editions to authenticated;
drop policy public_reader on public.editions;
create policy discover on public.editions for select to anon,authenticated using(visibility='public' and published_at<=now());
create policy private_release on public.editions for select to authenticated using(room in (select id from public.rooms));
revoke select on public.editions from anon;
grant select(id,book,visibility,share_mode,theme_tag,likes_count,remix_count,created,published_at) on public.editions to anon;

-- The random UUID is the bearer capability. No search, room ID, or private columns.
create function private.link_book(issue uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('book',book,'share_mode',share_mode,'visibility',visibility) from public.editions
 where id=issue and published_at<=now()
$$;
revoke all on function private.link_book(uuid) from public;
grant execute on function private.link_book(uuid) to anon,authenticated;
create function public.read_edition(issue uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select private.link_book(issue)
$$;
revoke all on function public.read_edition(uuid) from public;
grant execute on function public.read_edition(uuid) to anon,authenticated;

create table public.edition_likes(
 edition_id uuid not null references public.editions on delete cascade,
 user_id text not null default auth.uid(), primary key(edition_id,user_id)
);
create index likes_by_reader on public.edition_likes(user_id);
alter table public.edition_likes enable row level security;
grant select,insert(edition_id),delete on public.edition_likes to authenticated;
create policy see_own on public.edition_likes for select to authenticated using(user_id=(select auth.uid()));
create policy like_public on public.edition_likes for insert to authenticated with check(user_id=(select auth.uid()) and edition_id in (select id from public.editions where visibility='public'));
create policy unlike_own on public.edition_likes for delete to authenticated using(user_id=(select auth.uid()));
create function private.sum_likes() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then update public.editions set likes_count=likes_count+1 where id=new.edition_id;
 else update public.editions set likes_count=greatest(likes_count-1,0) where id=old.edition_id; end if;
 return null;
end $$;
revoke all on function private.sum_likes() from public;
create trigger count_likes after insert or delete on public.edition_likes for each row execute function private.sum_likes();
create function public.count_remix(issue uuid) returns integer language sql security definer set search_path='' as $$
 update public.editions set remix_count=remix_count+1 where id=issue and visibility='public' and published_at<=now() returning remix_count
$$;
revoke all on function public.count_remix(uuid) from public;
grant execute on function public.count_remix(uuid) to authenticated,anon;
create view public.showcase with (security_invoker=true) as
 select id,share_mode,theme_tag,likes_count,remix_count,published_at,book->>'title' as title,book->>'author' as author,
 (book-'pages')||jsonb_build_object('pages',jsonb_build_array((book->'pages'->0)-'voice'-'tracks')) as cover
 from public.editions where visibility='public' and published_at<=now();
grant select on public.showcase to anon,authenticated;
