-- Tuunup: store the evidence behind each issue (Step 3, free-sources plan).
-- NOT YET APPLIED. Waiting for Sam's approval. All affected tables are empty.
--
-- What it does, in plain words:
--   1. Renames "has_open_recall" to "has_recall". NHTSA tells us a recall was ISSUED for
--      the model year; whether one car still needs it depends on its VIN.
--   2. Adds the new evidence to each issue: manufacturer service bulletin numbers, the
--      mileage range owners reported when the part failed, and how many were towed.
--   3. Adds "issue_sources": the other sites (RepairPal, forums...) where the same problem
--      was confirmed, with the link. Only facts and links are kept, never copied text.
--   4. Lets the builder re-run safely on generations (no duplicate "8th gen" rows).

begin;

alter table public.issues rename column has_open_recall to has_recall;

alter table public.issues
  add column tsb_numbers    text[] not null default '{}',  -- manufacturer service bulletins
  add column miles_low      int,                          -- 25th percentile of reported failure mileage
  add column miles_high     int,                          -- 75th percentile
  add column miles_reported int not null default 0,       -- complaints that gave a mileage
  add column towed_count    int not null default 0;       -- complaints where the car was towed

create table public.issue_sources (
  issue_id   uuid not null references public.issues(id) on delete cascade,
  site       text not null,                 -- "RepairPal", "Honda-Tech"
  url        text not null,
  checked_at date not null default current_date,
  primary key (issue_id, url)
);

alter table public.issue_sources enable row level security;
create policy "public read" on public.issue_sources for select to anon, authenticated using (true);

alter table public.generations add constraint generations_model_name_key unique (model_id, name);

commit;
