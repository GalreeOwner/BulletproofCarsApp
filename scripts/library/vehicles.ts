// The seed list: which cars the library covers, how NHTSA spells them, and their
// generations (years that share a design). Generation years are US model years.
// They were entered by hand and should be spot-checked before launch.

export type Generation = { name: string; start: number; end: number };

export type SeedVehicle = {
  make: string; // display name, "Honda"
  model: string; // display name, "CR-V"
  slug: string; // URL part, "cr-v"
  nhtsaMake: string; // as NHTSA spells it, "HONDA"
  nhtsaModels: string[]; // exact NHTSA model names counted as this car
  generations: Generation[];
};

export const SEED_YEARS = { start: 2008, end: 2020 };

export const SEED: SeedVehicle[] = [
  {
    make: "Honda", model: "Civic", slug: "civic", nhtsaMake: "HONDA", nhtsaModels: ["CIVIC"],
    generations: [
      { name: "8th gen", start: 2006, end: 2011 },
      { name: "9th gen", start: 2012, end: 2015 },
      { name: "10th gen", start: 2016, end: 2021 },
    ],
  },
  {
    make: "Honda", model: "CR-V", slug: "cr-v", nhtsaMake: "HONDA", nhtsaModels: ["CR-V"],
    generations: [
      { name: "3rd gen", start: 2007, end: 2011 },
      { name: "4th gen", start: 2012, end: 2016 },
      { name: "5th gen", start: 2017, end: 2022 },
    ],
  },
  {
    make: "Honda", model: "Accord", slug: "accord", nhtsaMake: "HONDA", nhtsaModels: ["ACCORD"],
    generations: [
      { name: "8th gen", start: 2008, end: 2012 },
      { name: "9th gen", start: 2013, end: 2017 },
      { name: "10th gen", start: 2018, end: 2022 },
    ],
  },
  {
    make: "Toyota", model: "Camry", slug: "camry", nhtsaMake: "TOYOTA", nhtsaModels: ["CAMRY"],
    generations: [
      { name: "XV40", start: 2007, end: 2011 },
      { name: "XV50", start: 2012, end: 2017 },
      { name: "XV70", start: 2018, end: 2024 },
    ],
  },
  {
    make: "Toyota", model: "Corolla", slug: "corolla", nhtsaMake: "TOYOTA", nhtsaModels: ["COROLLA"],
    generations: [
      { name: "E130", start: 2003, end: 2008 },
      { name: "E140", start: 2009, end: 2013 },
      { name: "E170", start: 2014, end: 2019 },
      { name: "E210", start: 2020, end: 2025 },
    ],
  },
  {
    make: "Toyota", model: "RAV4", slug: "rav4", nhtsaMake: "TOYOTA", nhtsaModels: ["RAV4"],
    generations: [
      { name: "XA30", start: 2006, end: 2012 },
      { name: "XA40", start: 2013, end: 2018 },
      { name: "XA50", start: 2019, end: 2025 },
    ],
  },
  {
    make: "Ford", model: "F-150", slug: "f-150", nhtsaMake: "FORD", nhtsaModels: ["F-150"],
    generations: [
      { name: "11th gen", start: 2004, end: 2008 },
      { name: "12th gen", start: 2009, end: 2014 },
      { name: "13th gen", start: 2015, end: 2020 },
    ],
  },
  {
    make: "Ford", model: "Escape", slug: "escape", nhtsaMake: "FORD", nhtsaModels: ["ESCAPE"],
    generations: [
      { name: "2nd gen", start: 2008, end: 2012 },
      { name: "3rd gen", start: 2013, end: 2019 },
      { name: "4th gen", start: 2020, end: 2025 },
    ],
  },
  {
    make: "Chevrolet", model: "Silverado 1500", slug: "silverado-1500", nhtsaMake: "CHEVROLET",
    nhtsaModels: ["SILVERADO", "SILVERADO 1500"],
    generations: [
      { name: "GMT900", start: 2007, end: 2013 },
      { name: "K2XX", start: 2014, end: 2018 },
      { name: "T1XX", start: 2019, end: 2025 },
    ],
  },
  {
    make: "Chevrolet", model: "Equinox", slug: "equinox", nhtsaMake: "CHEVROLET", nhtsaModels: ["EQUINOX"],
    generations: [
      { name: "1st gen", start: 2005, end: 2009 },
      { name: "2nd gen", start: 2010, end: 2017 },
      { name: "3rd gen", start: 2018, end: 2024 },
    ],
  },
  {
    make: "Nissan", model: "Altima", slug: "altima", nhtsaMake: "NISSAN", nhtsaModels: ["ALTIMA"],
    generations: [
      { name: "4th gen", start: 2007, end: 2012 },
      { name: "5th gen", start: 2013, end: 2018 },
      { name: "6th gen", start: 2019, end: 2025 },
    ],
  },
  {
    make: "Jeep", model: "Wrangler", slug: "wrangler", nhtsaMake: "JEEP",
    nhtsaModels: [
      "WRANGLER", "WRANGLER UNLIMITED", "WRANGLER 2-DR 4X4", "WRANGLER 4-DR 4X2",
      "WRANGLER 4-DR 4X4", "WRANGLER SAHARA",
    ],
    generations: [
      { name: "JK", start: 2007, end: 2018 },
      { name: "JL", start: 2018, end: 2025 },
    ],
  },
  {
    make: "Jeep", model: "Grand Cherokee", slug: "grand-cherokee", nhtsaMake: "JEEP", nhtsaModels: ["GRAND CHEROKEE"],
    generations: [
      { name: "WK", start: 2005, end: 2010 },
      { name: "WK2", start: 2011, end: 2021 },
    ],
  },
  {
    make: "Subaru", model: "Outback", slug: "outback", nhtsaMake: "SUBARU", nhtsaModels: ["OUTBACK"],
    generations: [
      { name: "3rd gen", start: 2005, end: 2009 },
      { name: "4th gen", start: 2010, end: 2014 },
      { name: "5th gen", start: 2015, end: 2019 },
      { name: "6th gen", start: 2020, end: 2025 },
    ],
  },
  {
    make: "Volkswagen", model: "Jetta", slug: "jetta", nhtsaMake: "VOLKSWAGEN", nhtsaModels: ["JETTA"],
    generations: [
      { name: "Mk5", start: 2005, end: 2010 },
      { name: "Mk6", start: 2011, end: 2018 },
      { name: "Mk7", start: 2019, end: 2025 },
    ],
  },
];

export const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function findSeed(make: string, model: string): SeedVehicle | undefined {
  const mk = slugify(make), md = slugify(model);
  return SEED.find(
    (v) => (slugify(v.make) === mk || (mk === "chevy" && v.make === "Chevrolet") || (mk === "vw" && v.make === "Volkswagen")) &&
      (v.slug === md || slugify(v.model) === md || v.slug.startsWith(md + "-")),
  );
}
