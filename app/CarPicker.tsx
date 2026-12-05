"use client";

// Year → Make → Model. Each choice narrows the next list to cars we actually have pages for.
// The car list below the picker is plain links, so the site works with JavaScript off too.

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type PickerCar = { make: string; makeSlug: string; model: string; modelSlug: string; years: number[] };

export default function CarPicker({ cars }: { cars: PickerCar[] }) {
  const router = useRouter();
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");

  const years = useMemo(() => [...new Set(cars.flatMap((c) => c.years))].sort((a, b) => b - a), [cars]);
  const forYear = cars.filter((c) => c.years.includes(Number(year)));
  const makes = [...new Map(forYear.map((c) => [c.makeSlug, c.make])).entries()];
  const models = forYear.filter((c) => c.makeSlug === make);
  const ready = Boolean(year && make && model);
  const href = ready ? `/${make}/${model}/${year}` : undefined;

  return (
    <form
      className="panel"
      onSubmit={(e) => { e.preventDefault(); if (href) router.push(href); }}
      aria-label="Find your car"
    >
      <h2 className="display">Find your car</h2>
      <div className="row3">
        <div className="field">
          <label htmlFor="pick-year">Year</label>
          <select id="pick-year" value={year} onChange={(e) => { setYear(e.target.value); setMake(""); setModel(""); }}>
            <option value="">Year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pick-make">Make</label>
          <select id="pick-make" value={make} disabled={!year} onChange={(e) => { setMake(e.target.value); setModel(""); }}>
            <option value="">Make</option>
            {makes.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pick-model">Model</label>
          <select id="pick-model" value={model} disabled={!make} onChange={(e) => setModel(e.target.value)}>
            <option value="">Model</option>
            {models.map((c) => <option key={c.modelSlug} value={c.modelSlug}>{c.model}</option>)}
          </select>
        </div>
      </div>
      <button type="submit" className="btn" aria-disabled={!ready}>Show what fails</button>
    </form>
  );
}
