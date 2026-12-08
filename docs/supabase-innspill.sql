-- Innspill fra DNT Tegn (knappen «Innspill» i programmet).
-- Kjørt i Supabase-prosjektet Dntoo-verktoy 8. desember 2026 (SQL Editor). Rører ingen andre tabeller.
-- Tilgang: anon (nøkkelen i programmet) kan bare sette inn nye rader, ikke lese, endre eller slette.
-- Lese gjør vi i Supabase-dashboardet eller med Supabase-MCP-en (rollen postgres eller service_role).

create table if not exists public.dnt_tegn_innspill (
  id        bigint generated always as identity primary key,
  opprettet timestamptz not null default now(),
  type      text not null check (type in ('forslag', 'feil', 'sporsmal', 'annet')),
  tekst     text not null check (char_length(tekst) between 3 and 4000),
  navn      text check (char_length(navn) <= 100),
  kontekst  jsonb not null default '{}'::jsonb check (pg_column_size(kontekst) < 20000),
  tegning   jsonb check (pg_column_size(tegning) < 300000),
  status    text not null default 'ny' check (status in ('ny', 'lest', 'tatt med', 'avvist')),
  kommentar text
);

comment on table public.dnt_tegn_innspill is 'Innspill sendt fra DNT Tegn. anon kan bare sette inn.';

alter table public.dnt_tegn_innspill enable row level security;

-- Ingen tilgang for andre enn eieren, så bare innsetting i de kolonnene skjemaet fyller ut
revoke all on public.dnt_tegn_innspill from anon, authenticated;
grant insert (type, tekst, navn, kontekst, tegning) on public.dnt_tegn_innspill to anon;

drop policy if exists "Alle kan sende innspill" on public.dnt_tegn_innspill;
create policy "Alle kan sende innspill" on public.dnt_tegn_innspill
  for insert to anon
  with check (status = 'ny');

-- Ingen select-, update- eller delete-policy: anon kan ikke lese eller endre noe.
-- Programmet sender med «Prefer: return=minimal», så innsettingen trenger ikke å lese raden tilbake.

-- Vern mot misbruk (nøkkelen er offentlig): tak på antall innspill. Funksjonen ligger i et skjema som ikke er
-- eksponert i API-et, og teller som eier (anon kan ikke lese tabellen). Grensene kan heves ved behov.
create schema if not exists private;
revoke all on schema private from anon, authenticated;
create index if not exists dnt_tegn_innspill_opprettet on public.dnt_tegn_innspill (opprettet);
create or replace function private.dnt_tegn_innspill_tak() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.dnt_tegn_innspill where opprettet > now() - interval '1 hour') >= 30
     or (select count(*) from public.dnt_tegn_innspill where opprettet > now() - interval '1 day') >= 200 then
    raise exception 'For mange innspill akkurat nå, prøv igjen senere';
  end if;
  return new;
end $$;
revoke all on function private.dnt_tegn_innspill_tak() from public, anon, authenticated;
drop trigger if exists dnt_tegn_innspill_tak on public.dnt_tegn_innspill;
create trigger dnt_tegn_innspill_tak before insert on public.dnt_tegn_innspill
  for each row execute function private.dnt_tegn_innspill_tak();

-- Endring 8. desember 2026 (etter kontrollrunden) på en tabell som allerede fantes:
-- alter table public.dnt_tegn_innspill drop constraint if exists dnt_tegn_innspill_tegning_check;
-- alter table public.dnt_tegn_innspill add constraint dnt_tegn_innspill_tegning_check check (pg_column_size(tegning) < 300000);

-- Nyttige spørringer for oss:
-- select id, opprettet, type, navn, tekst, kontekst->>'visning' as visning from public.dnt_tegn_innspill where status = 'ny' order by opprettet;
-- update public.dnt_tegn_innspill set status = 'tatt med', kommentar = 'docs/known-bugs.md' where id = 1;
