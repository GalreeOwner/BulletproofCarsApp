-- Tuunup: let an extended warranty last a half year. Two Volkswagen programs run 8.5 years, and the
-- column only took whole numbers. Nothing already stored changes.
-- Sam ran it 18 Dec 2026.

alter table public.warranty_extensions alter column years type numeric(4,1);
