create table public.art_profile_owner (
  id integer primary key default 1 check (id = 1),
  user_id uuid not null references auth.users on delete cascade
);
alter table public.art_profile_owner enable row level security;
create policy "ArtProfile own membership" on public.art_profile_owner
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.art_profile_owner to authenticated;

create function public.is_art_profile_owner() returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.art_profile_owner where id = 1 and user_id = (select auth.uid())
  );
$$;
revoke execute on function public.is_art_profile_owner() from public, anon;
grant execute on function public.is_art_profile_owner() to authenticated;

create table public.art_profile_draft (
  id integer primary key default 1 check (id = 1),
  content jsonb not null,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.art_profile_draft enable row level security;
create policy "ArtProfile owner draft" on public.art_profile_draft for all to authenticated
  using ((select public.is_art_profile_owner())) with check ((select public.is_art_profile_owner()));
grant select, insert, update on public.art_profile_draft to authenticated;

create table public.art_profile_live (
  id integer primary key default 1 check (id = 1),
  content jsonb not null,
  revision integer not null check (revision > 0),
  media text[] not null default '{}',
  published_at timestamptz not null default now()
);
alter table public.art_profile_live enable row level security;
create policy "ArtProfile public gallery" on public.art_profile_live for select to anon, authenticated using (true);
create policy "ArtProfile owner initial publication" on public.art_profile_live for insert to authenticated
  with check ((select public.is_art_profile_owner()));
create policy "ArtProfile owner publication updates" on public.art_profile_live for update to authenticated
  using ((select public.is_art_profile_owner())) with check ((select public.is_art_profile_owner()));
grant select on public.art_profile_live to anon, authenticated;
grant insert, update on public.art_profile_live to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('artprofile-artwork', 'artprofile-artwork', false, 16777216, array['image/webp'])
on conflict (id) do nothing;

create policy "ArtProfile owner artwork upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'artprofile-artwork' and name ~ '^[0-9a-f]{64}[.]webp$'
    and (select public.is_art_profile_owner()));
create policy "ArtProfile owner draft artwork" on storage.objects for select to authenticated
  using (bucket_id = 'artprofile-artwork' and (select public.is_art_profile_owner()));
create policy "ArtProfile published artwork" on storage.objects for select to anon, authenticated
  using (bucket_id = 'artprofile-artwork' and name in (
    select unnest(media) from public.art_profile_live where id = 1
  ));

create function public.art_profile_media(p_content jsonb) returns text[]
language sql immutable security invoker set search_path = ''
as $$
  select coalesce(array_agg(distinct substring(path from 8)), '{}')
  from (
    select book->'cover'->>'image' as path from jsonb_array_elements(p_content->'books') book
    union all
    select page->>'image' from jsonb_array_elements(p_content->'books') book
      cross join lateral jsonb_array_elements(book->'pages') page
  ) images where path ~ '^/media/[0-9a-f]{64}[.]webp$';
$$;
revoke execute on function public.art_profile_media(jsonb) from public, anon;
grant execute on function public.art_profile_media(jsonb) to authenticated;

create function public.save_art_profile(p_expected integer, p_content jsonb, p_publish boolean)
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  current_revision integer;
  next_revision integer;
  public_content jsonb;
begin
  if not public.is_art_profile_owner() then
    raise exception using errcode = '42501', message = 'Studio access required';
  end if;
  if jsonb_typeof(p_content->'books') is distinct from 'array'
      or jsonb_typeof(p_content->'profile') is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Invalid gallery content';
  end if;
  if exists (
    select 1 from unnest(public.art_profile_media(p_content)) asset
    where not exists (
      select 1 from storage.objects where bucket_id = 'artprofile-artwork' and name = asset
    )
  ) then
    raise exception using errcode = '22023', message = 'Missing gallery image';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(642967107);
  select revision into current_revision from public.art_profile_draft where id = 1;
  if coalesce(current_revision, 0) <> p_expected then
    raise exception using errcode = '40001', message = 'Gallery revision changed';
  end if;
  next_revision := coalesce(current_revision, 0) + 1;
  insert into public.art_profile_draft(id, content, revision, updated_at)
    values (1, p_content, next_revision, now())
  on conflict (id) do update
    set content = excluded.content, revision = excluded.revision, updated_at = excluded.updated_at;

  if p_publish then
    select jsonb_set(p_content, '{books}', coalesce(jsonb_agg(book - 'visible' order by position), '[]'))
    into public_content
    from jsonb_array_elements(p_content->'books') with ordinality as ordered(book, position)
    where coalesce(book->'visible', 'true') = 'true';
    insert into public.art_profile_live(id, content, revision, media, published_at)
      values (1, public_content, next_revision, public.art_profile_media(public_content), now())
    on conflict (id) do update set
      content = excluded.content, revision = excluded.revision, media = excluded.media, published_at = excluded.published_at;
  end if;
  return next_revision;
end;
$$;
revoke execute on function public.save_art_profile(integer, jsonb, boolean) from public, anon;
grant execute on function public.save_art_profile(integer, jsonb, boolean) to authenticated;
