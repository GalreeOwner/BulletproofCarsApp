-- Tuunup rebuild: replace the old candidate/job pipeline with a lean, fitment-first schema.
-- Approved by Sam and applied in the Supabase SQL Editor, 29 Nov 2026. Verified: 16 tables, all empty.
--
-- What it does, in plain words:
--   Part 1 deletes every old table. All of them hold test data only (largest: 13 rows).
--          Login accounts (Supabase auth) are NOT touched.
--   Part 2 creates the new tables, including EMPTY repair-guide tables (jobs, parts per
--          job, issue links, videos/articles). v1 shows none of them; they exist so repair
--          guides can be switched on later without changing any other table.
--   Part 3 sets who can read what: the public can read the car and parts library;
--          store links, email sign-ups and click counts are server-only.
--
-- Everything runs in one transaction: if any line fails, nothing changes.

begin;

-- ─── Part 1: remove the old pipeline ────────────────────────────────────────
drop table if exists
  public.claim_evidence,
  public.issue_candidates,
  public.job_candidates,
  public.issue_jobs,
  public.job_parts,
  public.job_resources,
  public.howto_resources,
  public.jobs,
  public.leads,
  public.shop_accounts,
  public.user_job_status,
  public.user_profiles,
  public.user_vehicles,
  public.vehicle_generation_keywords,
  public.vehicle_issue_weights,
  public.vehicle_issues,
  public.vendor_offers,
  public.vendors,
  public.source_documents,
  public.sources,
  public.app_admins,
  public.parts,
  public.issues,
  public.vehicle_generations,
  public.models,
  public.makes
cascade;

-- ─── Part 2: new tables ─────────────────────────────────────────────────────

-- Vehicles ---------------------------------------------------------------
create table public.makes (
  id   uuid primary key default gen_random_uuid(),
  name text not null unique,              -- "Honda"
  slug text not null unique               -- "honda" (used in the URL)
);

create table public.models (
  id      uuid primary key default gen_random_uuid(),
  make_id uuid not null references public.makes(id) on delete cascade,
  name    text not null,                  -- "CR-V"
  slug    text not null,                  -- "cr-v"
  unique (make_id, slug)
);

-- Groups years that share a design, for "other years of this car" links.
create table public.generations (
  id         uuid primary key default gen_random_uuid(),
  model_id   uuid not null references public.models(id) on delete cascade,
  name       text not null,               -- "8th gen"
  year_start int  not null,
  year_end   int  not null,
  check (year_end >= year_start)
);

-- One row per year + trim + engine (+ drivetrain where it matters).
-- Fitment is recorded against this, which is what makes "exact fit" possible.
create table public.trims (
  id         uuid primary key default gen_random_uuid(),
  model_id   uuid not null references public.models(id) on delete cascade,
  year       int  not null check (year between 1980 and 2100),
  name       text not null,               -- "LX"
  engine     text not null,               -- "1.8L I4"
  drivetrain text not null default '',    -- "AWD", or blank when the model has one
  unique (model_id, year, name, engine, drivetrain)
);

-- Issues: one row per model + year + NHTSA component, so a re-run updates
-- the same row instead of adding a duplicate.
create table public.issues (
  id               uuid primary key default gen_random_uuid(),
  model_id         uuid not null references public.models(id) on delete cascade,
  year             int  not null check (year between 1980 and 2100),
  nhtsa_component  text not null,         -- raw NHTSA category, the re-run key
  title            text not null,         -- "AC stops blowing cold"
  part_name        text not null,         -- "AC compressor clutch relay"
  symptom          text not null,         -- one sentence
  urgency          smallint not null check (urgency in (1, 2, 3)),  -- 1 replace now, 2 plan for it, 3 watch it
  complaint_count  int  not null default 0,
  has_open_recall  boolean not null default false,
  recall_campaigns text[]  not null default '{}',   -- NHTSA campaign numbers
  crash_or_fire    boolean not null default false,
  strands_driver   boolean not null default false,
  diy_friendly     boolean not null default false,
  sort_order       int  not null default 0,          -- position within the page
  updated_at       timestamptz not null default now(),
  unique (model_id, year, nhtsa_component)
);

-- Parts: only real catalogue part numbers. Non-OEM parts must name the
-- factory number they replace, so nothing exists without a factory anchor.
create table public.parts (
  id                  uuid primary key default gen_random_uuid(),
  brand               text not null,      -- "Honda", "Denso"
  part_number         text not null,      -- as printed in the catalogue
  name                text not null,
  tier                text not null check (tier in ('oem', 'oe_match', 'upgrade')),
  replaces_oem_number text,               -- required unless tier = 'oem'
  upgrade_reason      text,               -- "aluminum housing instead of plastic"
  created_at          timestamptz not null default now(),
  unique (brand, part_number),
  check (tier = 'oem' or replaces_oem_number is not null)
);

-- Exact fit: a part shows for a trim ONLY if a row here says so,
-- and every row must name the catalogue page that proves it.
create table public.part_fitments (
  part_id     uuid not null references public.parts(id) on delete cascade,
  trim_id     uuid not null references public.trims(id) on delete cascade,
  source_url  text not null,
  verified_at timestamptz not null default now(),
  primary key (part_id, trim_id)
);

-- Which parts fix which issue.
create table public.issue_parts (
  issue_id   uuid not null references public.issues(id) on delete cascade,
  part_id    uuid not null references public.parts(id) on delete cascade,
  sort_order int  not null default 0,
  primary key (issue_id, part_id)
);

-- Repair guides (FUTURE: empty and not shown in v1) --------------------
-- A job is a repair ("Replace the front engine mount"). One job can serve the same
-- issue across several years. Parts on a job still show only with a fitment row.
create table public.jobs (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  slug              text unique,
  steps             text,                 -- plain-language steps
  difficulty        text check (difficulty in ('diy_easy', 'diy_moderate', 'professional')),
  time_minutes_low  int,
  time_minutes_high int,
  tools             text,
  disclaimer        text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table public.issue_jobs (
  issue_id   uuid not null references public.issues(id) on delete cascade,
  job_id     uuid not null references public.jobs(id) on delete cascade,
  sort_order int  not null default 0,
  primary key (issue_id, job_id)
);

create table public.job_parts (
  job_id     uuid not null references public.jobs(id) on delete cascade,
  part_id    uuid not null references public.parts(id) on delete cascade,
  quantity   int  not null default 1 check (quantity > 0),
  sort_order int  not null default 0,
  primary key (job_id, part_id)
);

-- How-to videos and articles for a job (replaces the old howto_resources + job_resources pair).
create table public.job_resources (
  id         uuid primary key default gen_random_uuid(),
  job_id     uuid not null references public.jobs(id) on delete cascade,
  kind       text not null check (kind in ('video', 'article', 'manual')),
  title      text not null,
  url        text not null,
  publisher  text,                        -- "1A Auto", "ChrisFix"
  sort_order int  not null default 0,
  unique (job_id, url)
);

-- Affiliate stores and links -------------------------------------------
create table public.stores (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null unique,  -- "FCP Euro"
  slug               text not null unique,
  website            text,
  network            text,                  -- "Amazon", "CJ", "Impact", "AvantLink"...
  allows_email_links boolean not null default false,
  terms_checked_at   date,
  notes              text
);

create table public.offers (
  id                   uuid primary key default gen_random_uuid(),
  part_id              uuid not null references public.parts(id) on delete cascade,
  store_id             uuid not null references public.stores(id) on delete cascade,
  url                  text not null,       -- the affiliate link
  expected_part_number text not null,       -- the weekly check looks for this on the page
  status               text not null default 'unchecked'
                       check (status in ('unchecked', 'ok', 'dead', 'wrong_part', 'out_of_stock')),
  last_checked_at      timestamptz,
  last_http_status     int,
  created_at           timestamptz not null default now(),
  unique (part_id, store_id)
);

-- Anonymous click counts: which link, which page, when. No personal data.
create table public.link_clicks (
  id         bigint generated always as identity primary key,
  offer_id   uuid references public.offers(id) on delete set null,
  page       text,
  clicked_at timestamptz not null default now()
);

-- Email sign-ups (after the checklist). Confirmed by email before use.
create table public.subscribers (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null unique check (email = lower(email)),
  model_id           uuid references public.models(id) on delete set null,
  year               int,
  confirm_token_hash text,
  confirmed_at       timestamptz,
  unsubscribed_at    timestamptz,
  created_at         timestamptz not null default now()
);

-- ─── Part 3: who can read what ──────────────────────────────────────────────
alter table public.makes         enable row level security;
alter table public.models        enable row level security;
alter table public.generations   enable row level security;
alter table public.trims         enable row level security;
alter table public.issues        enable row level security;
alter table public.parts         enable row level security;
alter table public.part_fitments enable row level security;
alter table public.issue_parts   enable row level security;
alter table public.stores        enable row level security;
alter table public.jobs          enable row level security;
alter table public.issue_jobs    enable row level security;
alter table public.job_parts     enable row level security;
alter table public.job_resources enable row level security;
alter table public.offers       enable row level security;  -- no policy: server only
alter table public.link_clicks   enable row level security;  -- no policy: server only
alter table public.subscribers   enable row level security;  -- no policy: server only

-- The public library: read-only for everyone. Nobody can write from the browser;
-- the build scripts write with the service key, which bypasses these rules.
create policy "public read" on public.makes         for select to anon, authenticated using (true);
create policy "public read" on public.models        for select to anon, authenticated using (true);
create policy "public read" on public.generations   for select to anon, authenticated using (true);
create policy "public read" on public.trims         for select to anon, authenticated using (true);
create policy "public read" on public.issues        for select to anon, authenticated using (true);
create policy "public read" on public.parts         for select to anon, authenticated using (true);
create policy "public read" on public.part_fitments for select to anon, authenticated using (true);
create policy "public read" on public.issue_parts   for select to anon, authenticated using (true);
create policy "public read" on public.stores        for select to anon, authenticated using (true);
create policy "public read" on public.jobs          for select to anon, authenticated using (true);
create policy "public read" on public.issue_jobs    for select to anon, authenticated using (true);
create policy "public read" on public.job_parts     for select to anon, authenticated using (true);
create policy "public read" on public.job_resources for select to anon, authenticated using (true);

commit;
