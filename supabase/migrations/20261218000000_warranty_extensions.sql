-- Tuunup: extended warranties (Sam approved and ran it 18 Dec 2026). Adds two tables; changes nothing that exists.
-- Filled by `npm run load-warranties`.

begin;

create table public.warranty_extensions (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  part         text not null,
  covers       text not null,
  conditions   text,
  years        int,                        -- empty = lifetime
  miles        int,                        -- empty = any mileage
  pays_percent int  not null default 100,
  source_url   text not null,
  checked_on   date not null
);

create table public.warranty_extension_years (
  extension_id uuid not null references public.warranty_extensions(id) on delete cascade,
  model_id     uuid not null references public.models(id) on delete cascade,
  year         int  not null,
  issue_id     uuid references public.issues(id) on delete set null,
  primary key (extension_id, model_id, year)
);
create index on public.warranty_extension_years (model_id, year);

-- Read-only for everyone; only the local loader (service key) can write.
alter table public.warranty_extensions      enable row level security;
alter table public.warranty_extension_years enable row level security;
create policy "public read" on public.warranty_extensions      for select to anon, authenticated using (true);
create policy "public read" on public.warranty_extension_years for select to anon, authenticated using (true);

commit;
