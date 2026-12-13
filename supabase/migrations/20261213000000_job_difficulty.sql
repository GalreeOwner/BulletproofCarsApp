-- Tuunup: add the fourth repair difficulty, "Pro only: safety" (Stage 2, 13 Dec 2026).
-- NOT YET APPLIED. Waiting for Sam's approval. The jobs table is empty, so nothing existing changes.
--
-- What it does, in plain words:
--   The jobs table only accepts three difficulty values today. This lets it accept a fourth,
--   'pro_safety', for repairs where the part stops, steers or protects the car (airbags,
--   seat belts, brake hydraulics, steering racks) or the work involves high voltage or fuel
--   under pressure. The level list itself lives in scripts/library/jobs.ts.

begin;

alter table public.jobs drop constraint jobs_difficulty_check;
alter table public.jobs add constraint jobs_difficulty_check
  check (difficulty in ('diy_easy', 'diy_moderate', 'professional', 'pro_safety'));

commit;
