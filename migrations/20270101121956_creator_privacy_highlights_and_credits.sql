create table public.profiles (
 user_id text primary key default auth.uid(),
 handle text not null unique check(handle ~ '^[a-z][a-z0-9-]{2,29}$'),
 display_name text not null check(length(btrim(display_name)) between 1 and 40 and position('@' in display_name)=0),
 short_bio text not null default '' check(length(short_bio)<=160 and short_bio !~* '[^ ]+@[^ ]+'),
 profile_visibility text not null default 'private' check(profile_visibility in ('private','public')),
 show_likes_count boolean not null default false, show_avatar_publicly boolean not null default false,
 allow_remixes_default boolean not null default true,
 avatar text check(avatar is null or (show_avatar_publicly and profile_visibility='public' and length(avatar)<700 and avatar ~ '^https://lh[0-9]+[.]googleusercontent[.]com/[a-zA-Z0-9/_=.-]+$'))
);
alter table public.profiles enable row level security;
grant select,insert,update,delete on public.profiles to authenticated;
create policy self_profile on public.profiles for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
alter table public.editions add column allow_remixes boolean not null default true;
grant insert(allow_remixes) on public.editions to authenticated;
alter table public.edition_likes add column liked_at timestamptz not null default now();
create index likes_week on public.edition_likes(liked_at);
create table private.credits(
 edition uuid not null references public.editions on delete cascade,
 pos smallint not null, artist text not null, credit text not null, primary key(edition,pos)
);
create index authorship on private.credits(artist);
create table private.remixers(
 member text not null, edition uuid not null references public.editions on delete cascade,
 primary key(member,edition)
);
create index counts_by_source on private.remixers(edition);
revoke all on private.credits,private.remixers from public,anon,authenticated;
alter table private.credits enable row level security;
alter table private.remixers enable row level security;
create function private.assign_credits() returns trigger language plpgsql security definer set search_path='' as $$
declare entry record; label text;
begin
 if new.book::text ~* '[a-z0-9_+.-]+@[a-z0-9.-]+[.][a-z]{2,}' or new.book::text like '%googleusercontent.com/%' then
   raise exception 'Remove email addresses and private profile links before publishing'; end if;
 for entry in select l.pos,l.artist,p.display_name from public.leaves l left join public.profiles p on p.user_id=l.artist and p.profile_visibility='public' where l.room=new.room loop
  label=coalesce(nullif(btrim(new.book->'pages'->entry.pos->>'by'),''),left(entry.display_name,32),'Contributor');
  new.book=jsonb_set(new.book,array['pages',entry.pos::text,'by'],to_jsonb(label));
  insert into private.credits(edition,pos,artist,credit) values(new.id,entry.pos,entry.artist,label);
 end loop;
 return new;
end $$;
-- Deferrable only for the credit rows inserted while a release is being checked.
alter table private.credits alter constraint credits_edition_fkey deferrable initially deferred;
revoke all on function private.assign_credits() from public;
create trigger write_credits before insert on public.editions for each row execute function private.assign_credits();
create or replace function private.link_book(issue uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('book',book,'share_mode',share_mode,'visibility',visibility,'allow_remixes',allow_remixes) from public.editions where id=issue and published_at<=now()
$$;
create or replace view public.showcase with (security_invoker=true) as
 select id,share_mode,theme_tag,likes_count,remix_count,published_at,book->>'title' as title,book->>'author' as author,
 (book-'pages')||jsonb_build_object('pages',jsonb_build_array((book->'pages'->0)-'voice'-'tracks')) as cover,
 allow_remixes, (select jsonb_agg(v->>'by' order by i) from jsonb_array_elements(book->'pages') with ordinality t(v,i)) as credits
 from public.editions where visibility='public' and published_at<=now();
grant select(allow_remixes) on public.editions to anon;
create or replace function public.count_remix(issue uuid) returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 update public.editions set remix_count=remix_count+1 where id=issue and visibility='public' and published_at<=now() and allow_remixes returning remix_count into n;
 if n is not null and auth.uid() is not null then insert into private.remixers values(auth.uid(),issue) on conflict do nothing; end if;
 return n;
end $$;
create function public.community_picks() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'top',(select jsonb_build_object('id',e.id,'title',e.book->>'title','n',count(*)) from public.editions e join public.edition_likes l on e.id=l.edition_id
 where e.visibility='public' and l.liked_at>=date_trunc('week',now() at time zone 'UTC') at time zone 'UTC' group by e.id order by count(*) desc,e.published_at desc,e.id limit 1),
 'remix',(select jsonb_build_object('id',id,'title',book->>'title','n',remix_count) from public.editions
 where visibility='public' and remix_count>0 order by remix_count desc,published_at desc,id limit 1))
$$;
revoke all on function public.community_picks() from public;
grant execute on function public.community_picks() to anon,authenticated;
create function public.creator(slug text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('handle',p.handle,'display_name',p.display_name,'short_bio',p.short_bio,
 'avatar',case when p.show_avatar_publicly then p.avatar end,
 'likes',case when p.show_likes_count then (select coalesce(sum(e.likes_count),0) from public.editions e join public.rooms r on r.id=e.room where r.owner_id=p.user_id and e.visibility='public') end,
 'stories',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'title',e.book->>'title','host',r.owner_id=p.user_id) order by e.published_at desc)
 from public.editions e join public.rooms r on r.id=e.room where e.visibility='public' and (r.owner_id=p.user_id or exists(select from private.credits c where c.edition=e.id and c.artist=p.user_id))),'[]'::jsonb),
 'badges',array_remove(array[
 case when exists(select from public.editions e join public.rooms r on r.id=e.room where r.owner_id=p.user_id and e.visibility='public') then 'First Issue' end,
 case when exists(select from public.rooms r where r.owner_id=p.user_id and review_required) then 'Story Starter' end,
 case when exists(select from private.credits c join public.editions e on e.id=c.edition join public.rooms r on r.id=e.room where c.artist=p.user_id and r.owner_id<>p.user_id and e.visibility='public') then 'Collaborator' end,
 case when exists(select from public.rooms r join public.editions e on r.id=e.room where r.owner_id=p.user_id and e.id::text=public.community_picks()->'top'->>'id') then 'Community Pick' end,
 case when exists(select from private.remixers where member=p.user_id) then 'Remixer' end
 ],null))
 from public.profiles p where p.handle=slug and p.profile_visibility='public'
$$;
revoke all on function public.creator(text) from public;
grant execute on function public.creator(text) to anon,authenticated;
alter table public.rooms add constraint prompt_alias check(position('@' in prompt)=0);
create table public.account_requests (
 member text not null default auth.uid(), kind text not null check(kind in ('deletion','report','data')),
 details text not null check(length(details) between 1 and 400), sent timestamptz not null default now(),
 primary key(member,kind)
);
alter table public.account_requests enable row level security;
grant select,insert(kind,details),delete on public.account_requests to authenticated;
create policy own_request on public.account_requests for all to authenticated using(member=(select auth.uid())) with check(member=(select auth.uid()));
create function public.my_publications() returns table(id uuid,title text,visibility text,published_at timestamptz) language sql stable security invoker set search_path='' as $$
 select e.id,e.book->>'title',e.visibility,e.published_at from public.editions e join public.rooms r on r.id=e.room where r.owner_id=auth.uid() order by e.published_at desc
$$;
revoke all on function public.my_publications() from public;
grant execute on function public.my_publications() to authenticated;
create function public.credit_links(issue uuid) returns table(pos smallint,handle text) language sql stable security definer set search_path='' as $$
 select c.pos,p.handle from private.credits c join public.profiles p on p.user_id=c.artist and p.profile_visibility='public' join public.editions e on e.id=c.edition and e.visibility='public' where c.edition=issue order by c.pos
$$;
revoke all on function public.credit_links(uuid) from public;
grant execute on function public.credit_links(uuid) to anon,authenticated;