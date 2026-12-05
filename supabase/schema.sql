-- Siłownia: schemat bazy w Supabase.
-- Wklej całość w Supabase → SQL Editor → New query → Run. Można uruchomić ponownie bez szkody.

create extension if not exists pgcrypto;

-- Para: dwie osoby, które widzą nawzajem swoje dane.
create table if not exists public.pairs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  created_at timestamptz not null default now()
);

-- Profil osoby. id = ukryte konto (auth.uid()).
create table if not exists public.profiles (
  id uuid primary key,
  name text not null,
  pair_id uuid references public.pairs(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Kod odzyskiwania (tylko skrót, nikt nie może go odczytać).
create table if not exists public.recovery (
  user_id uuid primary key,
  code_hash text not null unique
);

-- Wszystkie dane z telefonu w jednej tabeli: nazwa tabeli + id + treść wiersza.
create table if not exists public.records (
  owner_id uuid not null,
  tbl text not null,
  id text not null,
  data jsonb not null,
  updated_at bigint not null,
  deleted_at bigint,
  synced_at timestamptz not null default clock_timestamp(),
  primary key (owner_id, tbl, id)
);
create index if not exists records_synced_idx on public.records (synced_at);

-- Każdy zapis dostaje świeży czas serwera, po nim telefon pobiera tylko nowości.
create or replace function public.touch_synced_at() returns trigger language plpgsql as $$
begin new.synced_at := clock_timestamp(); return new; end $$;
drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
  for each row execute function public.touch_synced_at();

-- Para zalogowanej osoby.
create or replace function public.my_pair() returns uuid
language sql stable security definer set search_path = public, extensions as $$
  select pair_id from profiles where id = auth.uid()
$$;

-- Czy dana osoba jest w mojej parze (albo to ja).
create or replace function public.in_my_pair(uid uuid) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select uid = auth.uid() or exists (
    select 1 from profiles p where p.id = uid and p.pair_id is not null and p.pair_id = public.my_pair()
  )
$$;

alter table public.pairs enable row level security;
alter table public.profiles enable row level security;
alter table public.recovery enable row level security;
alter table public.records enable row level security;

drop policy if exists pairs_read on public.pairs;
create policy pairs_read on public.pairs for select to authenticated using (id = public.my_pair());

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (public.in_my_pair(id));
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid() and pair_id is null);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists records_read on public.records;
create policy records_read on public.records for select to authenticated using (public.in_my_pair(owner_id));
drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists records_update on public.records;
create policy records_update on public.records for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Uprawnienia: parę zmienia się tylko przez funkcje poniżej.
revoke all on public.pairs, public.profiles, public.recovery, public.records from anon, authenticated;
grant select on public.pairs to authenticated;
grant select, insert on public.profiles to authenticated;
grant update (name, updated_at) on public.profiles to authenticated;
grant select, insert, update on public.records to authenticated;

-- Utwórz parę i zwróć jej 6-znakowy kod.
create or replace function public.create_pair() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare c text; p uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'no profile'; end if;
  select pairs.code into c from pairs where id = (select pair_id from profiles where id = auth.uid());
  if c is not null then return c; end if;
  loop
    c := substr(translate(upper(encode(gen_random_bytes(8), 'base64')), '+/=0O1IL', ''), 1, 6);
    exit when length(c) = 6 and not exists (select 1 from pairs where code = c);
  end loop;
  insert into pairs (code) values (c) returning id into p;
  update profiles set pair_id = p, updated_at = now() where id = auth.uid();
  return c;
end $$;

-- Dołącz do pary po kodzie. Para może mieć najwyżej dwie osoby.
create or replace function public.join_pair(pair_code text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare p uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into p from pairs where code = upper(trim(pair_code));
  if p is null then return false; end if;
  if (select count(*) from profiles where pair_id = p and id <> auth.uid()) >= 2 then return false; end if;
  update profiles set pair_id = p, updated_at = now() where id = auth.uid();
  return found;
end $$;

-- Zapisz kod odzyskiwania (przechowujemy tylko skrót).
create or replace function public.set_recovery(code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into recovery (user_id, code_hash) values (auth.uid(), encode(digest(upper(trim(code)), 'sha256'), 'hex'))
  on conflict (user_id) do update set code_hash = excluded.code_hash;
end $$;

-- Przenieś dane ze starego konta (np. po usunięciu aplikacji) na nowe ukryte konto.
create or replace function public.restore_account(code text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare old uuid; me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  select user_id into old from recovery where code_hash = encode(digest(upper(trim(code)), 'sha256'), 'hex');
  if old is null then return false; end if;
  if old = me then return true; end if;
  delete from records where owner_id = me;
  delete from profiles where id = me;
  delete from recovery where user_id = me;
  update records set owner_id = me where owner_id = old;
  update profiles set id = me where id = old;
  update recovery set user_id = me where user_id = old;
  return true;
end $$;

revoke all on function public.create_pair(), public.join_pair(text), public.set_recovery(text), public.restore_account(text) from public, anon;
grant execute on function public.create_pair(), public.join_pair(text), public.set_recovery(text), public.restore_account(text), public.my_pair(), public.in_my_pair(uuid) to authenticated;
