// Which cars the library covers, how NHTSA spells them, and their generations (years that
// share a design). The list itself lives in catalog.ts, one row per car; this file turns those
// rows into SeedVehicle objects for the builder. Generation years are US model years.

import { CATALOG } from "./catalog";

export type Generation = { name: string; start: number; end: number };

export type SeedVehicle = {
  make: string; // display name, "Honda"
  model: string; // display name, "CR-V"
  slug: string; // URL part, "cr-v"
  nhtsaMake: string; // as NHTSA spells the make, "HONDA"
  nhtsaModels: string[]; // NHTSA model names counted as this car; "MAKE|MODEL" when filed under another make
  generations: Generation[];
  check: boolean; // generation years flagged for Sam's spot-check
};

/** Model years the library covers (Sam, 13 Dec 2026). */
export const SEED_YEARS = { start: 2000, end: 2025 };

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** NHTSA writes Mercedes both with and without the hyphen; everything else is the make in capitals. */
export const nhtsaMakeOf = (make: string) => make.toUpperCase().replace(/^MERCEDES BENZ$/, "MERCEDES-BENZ");

/** Each NHTSA make and model this car is filed under. */
export const nhtsaNames = (v: SeedVehicle) =>
  v.nhtsaModels.map((m) => (m.includes("|") ? { make: m.split("|")[0], model: m.split("|")[1] } : { make: v.nhtsaMake, model: m }));

function parseGenerations(car: string, s: string): Generation[] {
  const gens = s.split(";").map((part) => {
    const m = part.trim().match(/^(.+) (\d{4})-(\d{4})$/);
    if (!m) throw new Error(`catalog.ts: can't read generation "${part.trim()}" for ${car}`);
    const g = { name: m[1], start: +m[2], end: +m[3] };
    if (g.end < g.start) throw new Error(`catalog.ts: ${car} ${g.name} ends before it starts`);
    return g;
  });
  for (let i = 1; i < gens.length; i++)
    if (gens[i].start <= gens[i - 1].end) throw new Error(`catalog.ts: ${car} generations overlap (${gens[i - 1].name} and ${gens[i].name})`);
  return gens;
}

export const SEED: SeedVehicle[] = CATALOG.map(([make, model, nhtsa, gens, check]) => {
  const car = `${make} ${model}`;
  return {
    make, model, slug: slugify(model), nhtsaMake: nhtsaMakeOf(make),
    nhtsaModels: nhtsa.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean),
    generations: parseGenerations(car, gens),
    check: check === "check",
  };
});

// A car must be unique by make and URL, and an NHTSA name may belong to only one car.
{
  const seen = new Set<string>(), names = new Map<string, string>();
  for (const v of SEED) {
    const key = `${v.make}/${v.slug}`;
    if (seen.has(key)) throw new Error(`catalog.ts: ${key} is listed twice`);
    seen.add(key);
    for (const n of nhtsaNames(v)) {
      const k = `${n.make}|${n.model}`, owner = names.get(k);
      if (owner) throw new Error(`catalog.ts: NHTSA name ${k} is on both ${owner} and ${v.make} ${v.model}`);
      names.set(k, `${v.make} ${v.model}`);
    }
  }
}

export function findSeed(make: string, model: string): SeedVehicle | undefined {
  const mk = slugify(make), md = slugify(model);
  return SEED.find(
    (v) => (slugify(v.make) === mk || (mk === "chevy" && v.make === "Chevrolet") || (mk === "vw" && v.make === "Volkswagen")) &&
      (v.slug === md || slugify(v.model) === md || v.slug.startsWith(md + "-")),
  );
}
