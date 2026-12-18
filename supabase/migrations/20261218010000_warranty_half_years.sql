-- Tuunup: let an extended warranty last a half year. Two Volkswagen programs run 8.5 years, and the
-- column only took whole numbers. The table is empty, so nothing existing changes.
-- NOT YET APPLIED. Waiting for Sam.

alter table public.warranty_extensions alter column years type numeric(4,1);
